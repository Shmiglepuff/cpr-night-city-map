/**
 * Interactive pin markers layer: renders custom markers on the tactical stage,
 * handles hover dossier tooltips, click selection, drag-to-reposition, and
 * animated tactical radar pings.
 */

import { MAP_HEIGHT, MAP_WIDTH, VIEWPORT_LIMITS } from "../data/constants.js";
import { getCategory } from "../data/categories.js";
import { clampCoord } from "../state/pin-store.js";

/**
 * Escape arbitrary text safely for HTML insertion.
 *
 * @param {unknown} value
 * @returns {string}
 */
function esc(value) {
  if (typeof foundry?.utils?.escapeHTML === "function") {
    return foundry.utils.escapeHTML(String(value ?? ""));
  }
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Localize a district id safely.
 *
 * @param {string} districtId
 * @returns {string}
 */
export function localizeDistrict(districtId) {
  const map = {
    watson: "CPR_NCM.district.watson",
    westbrook: "CPR_NCM.district.westbrook",
    "city-center": "CPR_NCM.district.cityCenter",
    heywood: "CPR_NCM.district.heywood",
    "santo-domingo": "CPR_NCM.district.santoDomingo",
    pacifica: "CPR_NCM.district.pacifica",
    dogtown: "CPR_NCM.district.dogtown",
    "morro-rock": "CPR_NCM.district.morroRock",
    badlands: "CPR_NCM.district.badlands",
    bay: "CPR_NCM.district.bay",
  };
  const key = map[districtId];
  return key ? game.i18n.localize(key) : districtId || "";
}

/**
 * Render all visible pins into the pins container and attach pointer drag & click handlers.
 *
 * @param {object} options
 * @param {HTMLElement} options.containerEl
 * @param {Array<object>} options.pins
 * @param {string|null} options.selectedPinId
 * @param {boolean} options.showLabels
 * @param {boolean} options.dragLocked
 * @param {(pin: object) => boolean} options.canDragPin
 * @param {(event: PointerEvent) => { x: number, y: number }} options.eventToMapCoords
 * @param {(pinId: string) => void} options.onSelectPin
 * @param {(pinId: string) => void} options.onEditPin
 * @param {(pinId: string, x: number, y: number) => void} options.onMovePin
 * @param {(coords: { x: number, y: number }) => void} [options.onDragCoords]
 * @param {AbortSignal} options.signal
 */
export function renderPinsLayer(options) {
  const {
    containerEl,
    pins,
    selectedPinId,
    showLabels,
    dragLocked,
    canDragPin,
    eventToMapCoords,
    onSelectPin,
    onEditPin,
    onMovePin,
    onDragCoords,
    signal,
  } = options;

  if (!containerEl) return;
  containerEl.replaceChildren();

  const fragment = document.createDocumentFragment();

  for (const pin of pins) {
    const cat = getCategory(pin.category);
    const accent = pin.color || cat.color;
    const isSelected = pin.id === selectedPinId;
    const draggable = !dragLocked && canDragPin(pin);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ncm-pin";
    if (isSelected) btn.classList.add("is-selected");
    if (pin.gmOnly) btn.classList.add("is-gm-only");
    if (pin.status === "completed") btn.classList.add("is-completed");
    if (pin.status === "hostile") btn.classList.add("is-hostile");
    if (draggable) btn.classList.add("is-draggable");

    btn.dataset.pinId = pin.id;
    btn.style.left = `${pin.x}px`;
    btn.style.top = `${pin.y}px`;
    btn.style.setProperty("--ncm-pin-color", accent);
    btn.setAttribute(
      "aria-label",
      `${pin.name} — ${game.i18n.localize(cat.labelKey)} (${localizeDistrict(pin.district)})`,
    );
    btn.setAttribute("aria-pressed", isSelected ? "true" : "false");

    const linkedBadge = pin.linkedUuid
      ? `<span class="ncm-pin-link-dot" aria-hidden="true"><i class="fa-solid fa-link"></i></span>`
      : "";
    const gmBadge = pin.gmOnly
      ? `<span class="ncm-pin-gm-dot" aria-hidden="true"><i class="fa-solid fa-eye-slash"></i></span>`
      : "";
    const labelHtml = showLabels
      ? `<span class="ncm-pin-label">${esc(pin.name)}</span>`
      : "";

    const snippet = pin.notes
      ? `<p class="ncm-pin-tip-notes">${esc(pin.notes.slice(0, 110))}${pin.notes.length > 110 ? "…" : ""}</p>`
      : "";

    btn.innerHTML = `
      <span class="ncm-pin-beacon" aria-hidden="true">
        <span class="ncm-pin-hex"><i class="${esc(cat.icon)}"></i></span>
        <span class="ncm-pin-stem"></span>
        ${linkedBadge}
        ${gmBadge}
      </span>
      ${labelHtml}
      <span class="ncm-pin-tooltip" role="tooltip">
        <strong class="ncm-pin-tip-title">${esc(pin.name)}</strong>
        <span class="ncm-pin-tip-meta">${esc(game.i18n.localize(cat.labelKey))} · ${esc(localizeDistrict(pin.district))}</span>
        ${snippet}
      </span>
    `;

    attachPinPointerBehavior({
      pinEl: btn,
      pin,
      draggable,
      eventToMapCoords,
      onSelectPin,
      onEditPin,
      onMovePin,
      onDragCoords,
      signal,
    });

    fragment.appendChild(btn);
  }

  containerEl.appendChild(fragment);
}

/**
 * Wire click, double-click, and pointer drag-to-reposition on a pin button.
 */
function attachPinPointerBehavior({
  pinEl,
  pin,
  draggable,
  eventToMapCoords,
  onSelectPin,
  onEditPin,
  onMovePin,
  onDragCoords,
  signal,
}) {
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let dragging = false;
  let currentMapX = pin.x;
  let currentMapY = pin.y;

  pinEl.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      if (!draggable) return;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      dragging = false;
      pinEl.setPointerCapture?.(event.pointerId);
    },
    { signal },
  );

  pinEl.addEventListener(
    "pointermove",
    (event) => {
      if (pointerId === null || event.pointerId !== pointerId) return;
      if (
        !dragging &&
        Math.hypot(event.clientX - startX, event.clientY - startY) >=
          VIEWPORT_LIMITS.dragThresholdPx
      ) {
        dragging = true;
        pinEl.classList.add("is-dragging");
      }
      if (!dragging) return;
      const coords = eventToMapCoords(event);
      currentMapX = clampCoord(coords.x, 0, MAP_WIDTH);
      currentMapY = clampCoord(coords.y, 0, MAP_HEIGHT);
      pinEl.style.left = `${currentMapX}px`;
      pinEl.style.top = `${currentMapY}px`;
      onDragCoords?.({ x: currentMapX, y: currentMapY });
    },
    { signal },
  );

  const finishDrag = (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    const wasDragging = dragging;
    pointerId = null;
    dragging = false;
    pinEl.classList.remove("is-dragging");
    if (pinEl.hasPointerCapture?.(event.pointerId)) {
      pinEl.releasePointerCapture(event.pointerId);
    }
    if (wasDragging) {
      pinEl.dataset.justDragged = "1";
      window.setTimeout(() => delete pinEl.dataset.justDragged, 120);
      if (currentMapX !== pin.x || currentMapY !== pin.y) {
        onMovePin(pin.id, currentMapX, currentMapY);
      }
    }
  };

  pinEl.addEventListener("pointerup", finishDrag, { signal });
  pinEl.addEventListener("pointercancel", finishDrag, { signal });

  pinEl.addEventListener(
    "click",
    (event) => {
      event.stopPropagation();
      if (pinEl.dataset.justDragged === "1") return;
      onSelectPin(pin.id);
    },
    { signal },
  );

  pinEl.addEventListener(
    "dblclick",
    (event) => {
      event.stopPropagation();
      onEditPin(pin.id);
    },
    { signal },
  );
}

/**
 * Spawn an animated tactical radar ping ripple on the ping overlay layer.
 *
 * @param {HTMLElement|null} pingLayerEl
 * @param {{ x: number, y: number, color?: string, label?: string, senderName?: string }} ping
 */
export function spawnRadarPing(pingLayerEl, ping) {
  if (!pingLayerEl) return;
  const el = document.createElement("div");
  el.className = "ncm-radar-ping";
  el.style.left = `${clampCoord(ping.x, 0, MAP_WIDTH)}px`;
  el.style.top = `${clampCoord(ping.y, 0, MAP_HEIGHT)}px`;
  el.style.setProperty("--ncm-ping-color", ping.color || "#00f0ff");
  const tag = ping.label
    ? `${esc(ping.senderName || "")}: ${esc(ping.label)}`
    : esc(ping.senderName || "PING");
  el.innerHTML = `
    <span class="ncm-radar-ring ncm-radar-ring-1"></span>
    <span class="ncm-radar-ring ncm-radar-ring-2"></span>
    <span class="ncm-radar-core"></span>
    <span class="ncm-radar-tag">${tag}</span>
  `;
  pingLayerEl.appendChild(el);
  window.setTimeout(() => el.remove(), 3400);
}
