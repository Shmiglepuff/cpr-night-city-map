/**
 * Accessibility helpers following modern web guidance:
 * - Roving tabindex fallback for `role="toolbar"` when native `focusgroup` is unsupported
 * - Screen-reader polite status region announcer
 */

/**
 * Progressive-enhancement roving tabindex for toolbars that declare `focusgroup`.
 *
 * @param {HTMLElement|null} root
 * @param {AbortSignal} [signal]
 */
export function enhanceToolbars(root, signal) {
  if (!root) return;
  const nativeFocusgroup =
    typeof HTMLElement !== "undefined" && "focusgroup" in HTMLElement.prototype;
  if (nativeFocusgroup) return;

  const toolbars = root.querySelectorAll('[role="toolbar"][focusgroup]');
  for (const toolbar of toolbars) {
    const getItems = () =>
      [...toolbar.querySelectorAll('button:not([disabled]), a[href], [tabindex]')].filter(
        (el) => el.offsetParent !== null,
      );

    const items = getItems();
    items.forEach((item, idx) => {
      item.tabIndex = idx === 0 ? 0 : -1;
    });

    toolbar.addEventListener(
      "keydown",
      (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          return;
        }
        const currentItems = getItems();
        if (currentItems.length < 2) return;
        const currentIdx = currentItems.indexOf(document.activeElement);
        if (currentIdx === -1) return;

        event.preventDefault();
        let nextIdx = currentIdx;
        if (event.key === "ArrowRight") {
          nextIdx = (currentIdx + 1) % currentItems.length;
        } else if (event.key === "ArrowLeft") {
          nextIdx =
            (currentIdx - 1 + currentItems.length) % currentItems.length;
        } else if (event.key === "Home") {
          nextIdx = 0;
        } else if (event.key === "End") {
          nextIdx = currentItems.length - 1;
        }

        currentItems[currentIdx].tabIndex = -1;
        currentItems[nextIdx].tabIndex = 0;
        currentItems[nextIdx].focus();
      },
      { signal },
    );
  }
}

/**
 * Push a polite announcement into the window's `role="status"` live region.
 *
 * @param {HTMLElement|null} root
 * @param {string} message
 */
export function announceStatus(root, message) {
  const region = root?.querySelector("[data-ncm-live-region]");
  if (!region || !message) return;
  region.textContent = "";
  window.requestAnimationFrame(() => {
    region.textContent = message;
  });
}
