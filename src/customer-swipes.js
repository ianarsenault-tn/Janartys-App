export const PAGES = ["case", "library", "favorites", "alerts"];

const blockedControl = 'input, textarea, select, .library-search, a, video, [contenteditable]:not([contenteditable="false"]), button:not([data-act="open-story"], [data-act="customer-tab"], .visit-link)';
const pageAfter = (view, dx) => PAGES[PAGES.indexOf(view) + (dx < 0 ? 1 : -1)];
const minSwipe = 44;

export function setupCustomerSwipes(root, currentView, navigate) {
  let gesture = null;
  let suppressClickUntil = 0;
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function surface(target) {
    if (root.classList.contains("has-sheet") || !PAGES.includes(currentView()) ||
        target.closest(blockedControl) || !target.closest(".case-screen, .collection-screen, .customer-nav")) return null;
    return root.querySelector(".screen");
  }

  function cancel() {
    gesture?.screen.style.removeProperty("--swipe-offset");
    gesture?.screen.classList.remove("swiping");
    gesture = null;
  }

  function begin(target, point, type, id) {
    cancel();
    const screen = surface(target);
    // Reserve the system back/forward gesture at both edges of the display.
    if (!screen || point.clientX < 24 || point.clientX > window.innerWidth - 24) return;
    gesture = { screen, view: currentView(), type, id, x: point.clientX, y: point.clientY, horizontal: false };
  }

  function valid() {
    return gesture?.screen.isConnected && currentView() === gesture.view && !root.classList.contains("has-sheet");
  }

  function move(point, event) {
    if (!valid() || !event.cancelable) return cancel();
    const dx = point.clientX - gesture.x, dy = point.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 0.8) return cancel();
      gesture.horizontal = true;
      if (gesture.type === "pointer" && event.isTrusted && !root.hasPointerCapture(gesture.id)) {
        root.setPointerCapture(gesture.id);
      }
    }
    event.preventDefault();
    if (!reducedMotion()) {
      // Give the drag some resistance at the first and last tabs.
      const limit = pageAfter(gesture.view, dx) ? 42 : 12;
      gesture.screen.classList.remove("tab-forward", "tab-back");
      gesture.screen.classList.add("swiping");
      gesture.screen.style.setProperty("--swipe-offset", `${limit * Math.tanh(dx / 105)}px`);
    }
  }

  function finish(point, event) {
    if (!valid() || !point) return cancel();
    const { x, y, horizontal, view } = gesture;
    cancel();
    const dx = point.clientX - x, dy = point.clientY - y;
    // Very fast flicks may deliver the final displacement only on release.
    const swipe = Math.abs(dx) >= minSwipe && Math.abs(dx) >= Math.abs(dy) * 1.5;
    if (!horizontal && !swipe) return;
    if (event.cancelable) event.preventDefault();
    // A short horizontal drag or end-of-list bounce must not activate a card.
    suppressClickUntil = performance.now() + 400;
    const next = pageAfter(view, dx);
    if (swipe && next) navigate(next);
  }

  // A browser can emit both streams for one finger. Touch takes ownership
  // from pointerdown, including when WebKit later cancels its pointer stream.
  root.addEventListener("touchstart", event => {
    suppressClickUntil = 0;
    if (event.touches.length !== 1) return cancel();
    const touch = event.touches[0];
    begin(event.target, touch, "touch", touch.identifier);
  }, { passive: true });
  root.addEventListener("touchmove", event => {
    if (gesture?.type !== "touch") return;
    if (event.touches.length !== 1 || event.touches[0].identifier !== gesture.id) return cancel();
    move(event.touches[0], event);
  }, { passive: false });
  root.addEventListener("touchend", event => {
    if (gesture?.type !== "touch") return;
    if (event.touches.length) return cancel();
    finish(Array.from(event.changedTouches).find(t => t.identifier === gesture.id), event);
  }, { passive: false });
  root.addEventListener("touchcancel", cancel, { passive: true });

  root.addEventListener("pointerdown", event => {
    suppressClickUntil = 0;
    if (!event.isPrimary || event.button !== 0) return cancel();
    if (gesture?.type !== "touch") begin(event.target, event, "pointer", event.pointerId);
  });
  const ownsPointer = event => gesture?.type === "pointer" && gesture.id === event.pointerId;
  root.addEventListener("pointermove", event => {
    if (!ownsPointer(event)) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) return cancel();
    move(event, event);
  });
  root.addEventListener("pointerup", event => {
    if (ownsPointer(event)) finish(event, event);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    root.addEventListener(type, event => { if (ownsPointer(event)) cancel(); });
  }
  window.addEventListener("blur", cancel);
  root.addEventListener("click", event => {
    if (event.detail && performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  // A trackpad sends wheel deltas, including momentum after the fingers lift.
  // Switch at most once per continuous horizontal gesture.
  let lastWheel = -Infinity, distance = 0, paged = false;
  root.addEventListener("wheel", event => {
    if (event.ctrlKey || event.shiftKey || event.deltaMode !== 0 || !surface(event.target)) return;
    const now = performance.now();
    if (now - lastWheel > 220) { distance = 0; paged = false; }
    lastWheel = now;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.8) { distance = 0; return; }
    if (event.cancelable) event.preventDefault();
    if (paged) return;
    if (distance * event.deltaX < 0) distance = 0;
    distance += event.deltaX;
    if (Math.abs(distance) < 64) return;
    paged = true;
    const next = pageAfter(currentView(), -distance);
    if (next) navigate(next);
  }, { passive: false });
}
