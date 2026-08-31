const SELECTOR = [
  ".topbar",
  ".button",
  ".chip",
  ".prompt-card",
  ".context-card",
  ".saved-item",
  ".favorite",
  ".search-trigger",
  ".icon-btn",
  ".contact-strip a",
  ".mobile-nav__item",
  ".mobile-nav__more-link",
  ".search-result",
  ".drive-item"
].join(",");

interface SurfaceBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function getRelativePointerPosition(
  clientX: number,
  clientY: number,
  bounds: SurfaceBounds
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(bounds.width, clientX - bounds.left)),
    y: Math.max(0, Math.min(bounds.height, clientY - bounds.top))
  };
}

export function spotlight(root: HTMLElement): { destroy: () => void } {
  const finePointer = matchMedia("(pointer: fine)").matches;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!finePointer || reducedMotion) return { destroy() {} };

  const controller = new AbortController();
  let activeTarget: HTMLElement | null = null;
  let activeBounds: DOMRect | null = null;
  let pointerFrame = 0;
  let latestEvent: PointerEvent | null = null;

  const clearActiveTarget = () => {
    activeTarget?.removeAttribute("data-spotlight-active");
    activeTarget = null;
    activeBounds = null;
  };

  const invalidateBounds = () => {
    activeBounds = null;
  };

  const paint = () => {
    pointerFrame = 0;
    if (!latestEvent) return;

    const { clientX, clientY, target } = latestEvent;
    const nextTarget = target instanceof Element
      ? target.closest<HTMLElement>(SELECTOR)
      : null;

    if (nextTarget !== activeTarget) {
      clearActiveTarget();
      activeTarget = nextTarget;
      if (activeTarget) {
        activeTarget.dataset.pointerSpotlight = "";
        activeTarget.dataset.spotlightActive = "";
      }
    }

    if (activeTarget && !activeBounds) activeBounds = activeTarget.getBoundingClientRect();
    const localPosition = activeTarget && activeBounds
      ? getRelativePointerPosition(clientX, clientY, activeBounds)
      : null;

    root.style.setProperty("--pointer-x", `${clientX}px`);
    root.style.setProperty("--pointer-y", `${clientY}px`);
    root.dataset.pointerActive = "";

    if (activeTarget && localPosition) {
      activeTarget.style.setProperty("--spotlight-x", `${localPosition.x}px`);
      activeTarget.style.setProperty("--spotlight-y", `${localPosition.y}px`);
    }
  };

  const schedule = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    latestEvent = event;
    if (!pointerFrame) pointerFrame = requestAnimationFrame(paint);
  };

  const reset = () => {
    if (pointerFrame) cancelAnimationFrame(pointerFrame);
    pointerFrame = 0;
    latestEvent = null;
    clearActiveTarget();
    root.removeAttribute("data-pointer-active");
  };

  document.addEventListener("pointermove", schedule, {
    passive: true,
    signal: controller.signal
  });
  document.addEventListener("scroll", invalidateBounds, {
    passive: true,
    capture: true,
    signal: controller.signal
  });
  addEventListener("resize", invalidateBounds, {
    passive: true,
    signal: controller.signal
  });
  root.addEventListener("pointerleave", reset, { signal: controller.signal });
  addEventListener("blur", reset, { signal: controller.signal });

  return {
    destroy() {
      controller.abort();
      reset();
    }
  };
}
