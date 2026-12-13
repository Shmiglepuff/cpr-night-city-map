/**
 * Multiplayer socket synchronization for live map pings and player-to-GM
 * pin mutations (since Foundry only allows GMs to write world settings).
 */

import { MODULE_ID, SOCKET_CHANNEL } from "../data/constants.js";
import {
  canCreatePin,
  canModifyPin,
  getPermissionMode,
  getStoredPins,
  normalizePin,
  removePinFromList,
  saveAllPinsAsGM,
  upsertPinInList,
} from "./pin-store.js";

const pingListeners = new Set();

/**
 * Subscribe to incoming live map ping events.
 *
 * @param {(payload: object) => void} handler
 * @returns {() => void} Unsubscribe callback
 */
export function onMapPing(handler) {
  pingListeners.add(handler);
  return () => pingListeners.delete(handler);
}

/**
 * Broadcast a tactical radar ping to all connected players (and handle locally).
 *
 * @param {object} payload
 * @param {number} payload.x
 * @param {number} payload.y
 * @param {string} [payload.pinId]
 * @param {string} [payload.label]
 * @param {string} [payload.color]
 * @param {boolean} [payload.focus]
 */
export function broadcastPing(payload) {
  const message = {
    type: "ping",
    x: Number(payload.x) || 0,
    y: Number(payload.y) || 0,
    pinId: payload.pinId ?? "",
    label: String(payload.label ?? "").slice(0, 120),
    color: payload.color || "#00f0ff",
    focus: Boolean(payload.focus),
    senderId: game.user?.id ?? "",
    senderName: game.user?.name ?? "Netrunner",
  };

  for (const listener of pingListeners) {
    listener(message);
  }
  game.socket?.emit(SOCKET_CHANNEL, message);
}

/**
 * Save (create or update) a pin — writes directly when GM, or relays via socket
 * to the active GM when a player has permission.
 *
 * @param {object} rawPin
 * @returns {Promise<{ ok: boolean, pin?: object, relayed?: boolean, reason?: string }>}
 */
export async function savePin(rawPin) {
  const user = game.user;
  const permissionMode = getPermissionMode();
  const pins = getStoredPins();
  const existing = rawPin?.id ? pins.find((p) => p.id === rawPin.id) : null;

  if (existing) {
    if (!canModifyPin(user, existing, permissionMode)) {
      return { ok: false, reason: "permission" };
    }
  } else if (!canCreatePin(user, permissionMode)) {
    return { ok: false, reason: "permission" };
  }

  const normalized = normalizePin(rawPin, {
    userId: existing?.authorId || user?.id,
    userName: existing?.authorName || user?.name,
    isGM: Boolean(user?.isGM),
  });

  if (user?.isGM) {
    const next = upsertPinInList(pins, normalized);
    await saveAllPinsAsGM(next);
    return { ok: true, pin: normalized, relayed: false };
  }

  if (!game.users?.activeGM) {
    return { ok: false, reason: "no-gm" };
  }

  game.socket.emit(SOCKET_CHANNEL, {
    type: "mutatePin",
    action: "upsert",
    pin: normalized,
    senderId: user.id,
  });
  return { ok: true, pin: normalized, relayed: true };
}

/**
 * Delete a pin by id — writes directly when GM, or relays to active GM when player.
 *
 * @param {string} pinId
 * @returns {Promise<{ ok: boolean, relayed?: boolean, reason?: string }>}
 */
export async function deletePin(pinId) {
  const user = game.user;
  const permissionMode = getPermissionMode();
  const pins = getStoredPins();
  const existing = pins.find((p) => p.id === pinId);
  if (!existing) return { ok: false, reason: "not-found" };

  if (!canModifyPin(user, existing, permissionMode)) {
    return { ok: false, reason: "permission" };
  }

  if (user?.isGM) {
    const next = removePinFromList(pins, pinId);
    await saveAllPinsAsGM(next);
    return { ok: true, relayed: false };
  }

  if (!game.users?.activeGM) {
    return { ok: false, reason: "no-gm" };
  }

  game.socket.emit(SOCKET_CHANNEL, {
    type: "mutatePin",
    action: "delete",
    pinId,
    senderId: user.id,
  });
  return { ok: true, relayed: true };
}

/**
 * Process a relayed player pin mutation strictly on the single active GM client.
 *
 * @param {object} data
 */
async function handleRelayedMutation(data) {
  if (game.users.activeGM !== game.user) return;
  const sender = game.users.get(data.senderId);
  if (!sender) return;

  const permissionMode = getPermissionMode();
  const pins = getStoredPins();

  if (data.action === "upsert" && data.pin) {
    const existing = pins.find((p) => p.id === data.pin.id);
    if (existing) {
      if (!canModifyPin(sender, existing, permissionMode)) return;
    } else if (!canCreatePin(sender, permissionMode)) {
      return;
    }

    const sanitized = normalizePin(data.pin, {
      userId: existing?.authorId || sender.id,
      userName: existing?.authorName || sender.name,
      isGM: Boolean(sender.isGM),
    });
    await saveAllPinsAsGM(upsertPinInList(pins, sanitized));
    return;
  }

  if (data.action === "delete" && typeof data.pinId === "string") {
    const existing = pins.find((p) => p.id === data.pinId);
    if (!existing || !canModifyPin(sender, existing, permissionMode)) return;
    await saveAllPinsAsGM(removePinFromList(pins, data.pinId));
  }
}

/**
 * Attach the module socket listener once during Foundry `ready`.
 */
export function registerSocketListener() {
  game.socket?.on(SOCKET_CHANNEL, async (data) => {
    if (!data || typeof data !== "object") return;
    if (data.type === "ping") {
      for (const listener of pingListeners) {
        listener(data);
      }
      if (data.senderId !== game.user?.id && data.label) {
        const msg = game.i18n.format("CPR_NCM.toast.remotePing", {
          user: data.senderName || "Netrunner",
          label: data.label,
        });
        ui.notifications?.info(msg);
      }
      return;
    }
    if (data.type === "mutatePin") {
      await handleRelayedMutation(data);
    }
  });
}

export { MODULE_ID };
