// Tapping outside the popup closes it, like the ✕ button (0.63.0).
// The <dialog> element is the target of clicks on its own frame AND on the ::backdrop, so the two are told apart by position:
// a click whose point lies outside the dialog's box was on the backdrop.

/** True when the point (x, y) lies outside the rectangle (a getBoundingClientRect result). */
export function isOutsideRect(rect, x, y) {
  if (!rect) return false;
  return x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
}

/**
 * Should this click close the popup?
 * - the press AND the release must both be on the backdrop (a text selection dragged out of the popup must not close it)
 * - a click with no position (keyboard-triggered, x = y = 0) never closes
 * - never while the bulk-scan camera is open (a stray tap must not end a capture; the camera keeps its ✕ / Esc)
 */
export function shouldCloseOnBackdrop({ rect, down, up, cameraOpen = false }) {
  if (cameraOpen) return false;
  if (!down || !up) return false;
  if (!(up.x || up.y)) return false;
  return isOutsideRect(rect, down.x, down.y) && isOutsideRect(rect, up.x, up.y);
}
