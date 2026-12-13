/**
 * Socket relay enabling players to create native Map Notes + Journal pages on
 * the Night City Scene via the active GM client when `allowPlayerPins` is enabled.
 */

import { MODULE_ID, SETTINGS_KEYS, SOCKET_CHANNEL } from "../data/constants.js";
import { createNativePinAsGM } from "./pin-creator.js";

/**
 * Register the module socket handler once on `ready`.
 */
export function registerSocketListener() {
  game.socket?.on(SOCKET_CHANNEL, async (data) => {
    if (!data || data.type !== "createPin") return;
    if (game.users.activeGM !== game.user) return;
    if (!game.settings.get(MODULE_ID, SETTINGS_KEYS.ALLOW_PLAYER_PINS)) return;

    const sender = game.users.get(data.senderId);
    if (!sender || !data.pin?.name) return;

    await createNativePinAsGM({
      name: String(data.pin.name).trim().slice(0, 120),
      category: String(data.pin.category ?? "note"),
      notes: String(data.pin.notes ?? "").slice(0, 4000),
      x: Number(data.pin.x) || 1344,
      y: Number(data.pin.y) || 756,
      gmOnly: false,
      authorId: sender.id,
    });
  });
}
