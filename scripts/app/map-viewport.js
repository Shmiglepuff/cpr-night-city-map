/**
 * Pan & zoom viewport engine for the Tactical Night City Atlas.
 * Keeps transform math pure and deterministic while smoothly anchoring
 * cursor-centered wheel zooming and supporting `prefers-reduced-motion`.
 */

import { MAP_HEIGHT, MAP_WIDTH, VIEWPORT_LIMITS } from "../data/constants.js";

/**
 * Clamp scale within configured viewport bounds.
 *
 * @param {number} scale
 * @returns {number}
 */
export function clampScale(scale) {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(
    VIEWPORT_LIMITS.maxScale,
    Math.max(VIEWPORT_LIMITS.minScale, scale),
  );
}

/**
 * Compute pan/scale values so the entire virtual map fits cleanly inside a viewport.
 *
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 * @param {number} [padding=28]
 * @returns {{ x: number, y: number, scale: number }}
 */
export function computeFitTransform(
  viewportWidth,
  viewportHeight,
  padding = 28,
) {
  const w = Math.max(100, viewportWidth - padding * 2);
  const h = Math.max(100, viewportHeight - padding * 2);
  const scale = clampScale(Math.min(w / MAP_WIDTH, h / MAP_HEIGHT));
  const x = (viewportWidth - MAP_WIDTH * scale) / 2;
  const y = (viewportHeight - MAP_HEIGHT * scale) / 2;
  return { x, y, scale };
}

/**
 * Compute updated `{ x, y, scale }` after zooming around a viewport-relative anchor point.
 *
 * @param {{ x: number, y: number, scale: number }} state
 * @param {number} nextScale
 * @param {number} anchorViewportX
 * @param {number} anchorViewportY
 * @returns {{ x: number, y: number, scale: number }}
 */
export function zoomAroundPoint(
  state,
  nextScale,
  anchorViewportX,
  anchorViewportY,
) {
  const clamped = clampScale(nextScale);
  const ratio = clamped / (state.scale || 1);
  return {
    x: anchorViewportX - (anchorViewportX - state.x) * ratio,
    y: anchorViewportY - (anchorViewportY - state.y) * ratio,
    scale: clamped,
  };
}

/**
 * Convert viewport-relative coordinates into virtual map coordinates `(0..MAP_WIDTH, 0..MAP_HEIGHT)`.
 *
 * @param {{ x: number, y: number, scale: number }} state
 * @param {number} viewportX
 * @param {number} viewportY
 * @returns {{ x: number, y: number }}
 */
export function viewportToMapCoords(state, viewportX, viewportY) {
  const scale = state.scale || 1;
  return {
    x: (viewportX - state.x) / scale,
    y: (viewportY - state.y) / scale,
  };
}

/**
 * Interactive DOM controller wrapping pan, cursor-zoom, flyTo, and keyboard navigation.
 */
export class MapViewportController {
  /**
   * @param {object} options
   * @param {HTMLElement} options.viewportEl
   * @param {HTMLElement} options.stageEl
   * @param {(state: { x: number, y: number, scale: number }) => void} [options.onTransform]
   * @param {(coords: { x: number, y: number }) => void} [options.onCursorMove]
   * @param {(coords: { x: number, y: number }, event: MouseEvent) => void} [options.onMapClick]
   * @param {(coords: { x: number, y: number }, event: MouseEvent) => void} [options.onMapContextMenu]
   */
  constructor(options) {
    this.viewportEl = options.viewportEl;
    this.stageEl = options.stageEl;
    this.onTransform = options.onTransform ?? (() => {});
    this.onCursorMove = options.onCursorMove ?? (() => {});
    this.onMapClick = options.onMapClick ?? (() => {});
    this.onMapContextMenu = options.onMapContextMenu ?? (() => {});

    this.state = { x: 0, y: 0, scale: 1 };
    this._dragging = false;
    this._moved = false;
    this._startClientX = 0;
    this._startClientY = 0;
    this._startPanX = 0;
    this._startPanY = 0;
    this._pointerId = null;
    this._abort = new AbortController();

    this.#bindEvents();
  }

  /**
   * Apply current CSS transform and inverse-scale variable to the stage element.
   *
   * @param {boolean} [animate=false]
   */
  apply(animate = false) {
    if (!this.stageEl) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    this.stageEl.classList.toggle("is-flying", Boolean(animate && !reduceMotion));
    this.stageEl.style.transform = `translate3d(${this.state.x}px, ${this.state.y}px, 0) scale(${this.state.scale})`;
    this.stageEl.style.setProperty(
      "--ncm-inv-scale",
      String(Number((1 / this.state.scale).toFixed(4))),
    );
    this.onTransform({ ...this.state });
  }

  /**
   * Fit the entire atlas inside the viewport bounds.
   *
   * @param {boolean} [animate=false]
   */
  fitToView(animate = false) {
    if (!this.viewportEl) return;
    const rect = this.viewportEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.state = computeFitTransform(rect.width, rect.height, 24);
    this.apply(animate);
  }

  /**
   * Zoom relative to the center of the viewport.
   *
   * @param {number} factor
   */
  zoomBy(factor) {
    if (!this.viewportEl) return;
    const rect = this.viewportEl.getBoundingClientRect();
    this.state = zoomAroundPoint(
      this.state,
      this.state.scale * factor,
      rect.width / 2,
      rect.height / 2,
    );
    this.apply(true);
  }

  /**
   * Center the viewport smoothly on a virtual map coordinate.
   *
   * @param {number} mapX
   * @param {number} mapY
   * @param {number} [targetScale]
   */
  flyTo(mapX, mapY, targetScale) {
    if (!this.viewportEl) return;
    const rect = this.viewportEl.getBoundingClientRect();
    const scale = clampScale(
      targetScale ?? Math.max(this.state.scale, 1.35),
    );
    this.state = {
      scale,
      x: rect.width / 2 - mapX * scale,
      y: rect.height / 2 - mapY * scale,
    };
    this.apply(true);
  }

  /**
   * Convert a pointer/mouse event's client coordinates into virtual map coordinates.
   *
   * @param {MouseEvent|PointerEvent} event
   * @returns {{ x: number, y: number }}
   */
  eventToMapCoords(event) {
    const rect = this.viewportEl.getBoundingClientRect();
    return viewportToMapCoords(
      this.state,
      event.clientX - rect.left,
      event.clientY - rect.top,
    );
  }

  /**
   * Restore an existing transform snapshot (e.g. across re-renders).
   *
   * @param {{ x: number, y: number, scale: number }} snapshot
   */
  restore(snapshot) {
    if (!snapshot || !Number.isFinite(snapshot.scale)) {
      this.fitToView(false);
      return;
    }
    this.state = {
      x: Number(snapshot.x) || 0,
      y: Number(snapshot.y) || 0,
      scale: clampScale(snapshot.scale),
    };
    this.apply(false);
  }

  destroy() {
    this._abort.abort();
  }

  #bindEvents() {
    const { signal } = this._abort;
    const el = this.viewportEl;
    if (!el) return;

    el.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        const rect = el.getBoundingClientRect();
        const factor =
          event.deltaY < 0
            ? VIEWPORT_LIMITS.wheelStep
            : 1 / VIEWPORT_LIMITS.wheelStep;
        this.state = zoomAroundPoint(
          this.state,
          this.state.scale * factor,
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        this.apply(false);
      },
      { passive: false, signal },
    );

    el.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0 && event.button !== 1) return;
        if (event.target.closest(".ncm-pin, .ncm-floating-hud")) return;
        this._dragging = true;
        this._moved = false;
        this._pointerId = event.pointerId;
        this._startClientX = event.clientX;
        this._startClientY = event.clientY;
        this._startPanX = this.state.x;
        this._startPanY = this.state.y;
        this.stageEl.classList.remove("is-flying");
        el.classList.add("is-panning");
        el.setPointerCapture?.(event.pointerId);
      },
      { signal },
    );

    el.addEventListener(
      "pointermove",
      (event) => {
        const coords = this.eventToMapCoords(event);
        this.onCursorMove(coords);

        if (!this._dragging || event.pointerId !== this._pointerId) return;
        const dx = event.clientX - this._startClientX;
        const dy = event.clientY - this._startClientY;
        if (
          !this._moved &&
          Math.hypot(dx, dy) >= VIEWPORT_LIMITS.dragThresholdPx
        ) {
          this._moved = true;
        }
        if (this._moved) {
          this.state.x = this._startPanX + dx;
          this.state.y = this._startPanY + dy;
          this.apply(false);
        }
      },
      { signal },
    );

    const endPan = (event) => {
      if (!this._dragging || event.pointerId !== this._pointerId) return;
      const wasClick = !this._moved && event.button === 0;
      this._dragging = false;
      this._pointerId = null;
      el.classList.remove("is-panning");
      if (el.hasPointerCapture?.(event.pointerId)) {
        el.releasePointerCapture(event.pointerId);
      }
      if (wasClick) {
        this.onMapClick(this.eventToMapCoords(event), event);
      }
    };

    el.addEventListener("pointerup", endPan, { signal });
    el.addEventListener("pointercancel", endPan, { signal });

    el.addEventListener(
      "contextmenu",
      (event) => {
        if (event.target.closest(".ncm-pin, .ncm-floating-hud")) return;
        event.preventDefault();
        this.onMapContextMenu(this.eventToMapCoords(event), event);
      },
      { signal },
    );

    el.addEventListener(
      "keydown",
      (event) => {
        if (event.target.closest("input, textarea, select")) return;
        const step = 90;
        if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          this.zoomBy(VIEWPORT_LIMITS.zoomStep);
        } else if (event.key === "-" || event.key === "_") {
          event.preventDefault();
          this.zoomBy(1 / VIEWPORT_LIMITS.zoomStep);
        } else if (event.key === "0") {
          event.preventDefault();
          this.fitToView(true);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          this.state.x += step;
          this.apply(false);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          this.state.x -= step;
          this.apply(false);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          this.state.y += step;
          this.apply(false);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          this.state.y -= step;
          this.apply(false);
        }
      },
      { signal },
    );
  }
}
