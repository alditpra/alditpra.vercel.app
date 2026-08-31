const VIEWPORT_MARGIN = 12;
const TOOLTIP_GAP = 12;

interface TriggerRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface TooltipRect {
  width: number;
  height: number;
}

interface ViewportRect {
  left?: number;
  top?: number;
  width: number;
  height: number;
}

export function togglePinnedModel(currentId: string | null, nextId: string): string | null {
  return currentId === nextId ? null : nextId;
}

export function getTooltipPosition(
  triggerRect: TriggerRect,
  tooltipRect: TooltipRect,
  viewport: ViewportRect
): { left: number; top: number } {
  const viewportLeft = viewport.left ?? 0;
  const viewportTop = viewport.top ?? 0;
  const minLeft = viewportLeft + VIEWPORT_MARGIN;
  const maxLeft = viewportLeft + viewport.width - tooltipRect.width - VIEWPORT_MARGIN;
  const minTop = viewportTop + VIEWPORT_MARGIN;
  const maxTop = viewportTop + viewport.height - tooltipRect.height - VIEWPORT_MARGIN;
  const centeredLeft = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
  const hasRoomAbove = triggerRect.top - TOOLTIP_GAP - tooltipRect.height >= minTop;
  const preferredTop = hasRoomAbove
    ? triggerRect.top - TOOLTIP_GAP - tooltipRect.height
    : triggerRect.bottom + TOOLTIP_GAP;

  return {
    left: Math.max(minLeft, Math.min(maxLeft, centeredLeft)),
    top: Math.max(minTop, Math.min(maxTop, preferredTop))
  };
}

export function modelTooltip(section: HTMLElement): { destroy: () => void } {
  const controller = new AbortController();
  const triggers = [...section.querySelectorAll<HTMLElement>("[data-model-tooltip-trigger]")];
  let activeTrigger: HTMLElement | null = null;
  let pinnedTrigger: HTMLElement | null = null;
  let observer: IntersectionObserver | null = null;
  let enterFrame = 0;
  let positionFrame = 0;

  const tooltipFor = (trigger: HTMLElement): HTMLElement | null => {
    const id = trigger.getAttribute("aria-controls");
    return id ? section.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null;
  };

  const isOpen = (tooltip: HTMLElement): boolean => {
    if (typeof tooltip.showPopover === "function") return tooltip.matches(":popover-open");
    return tooltip.hasAttribute("data-open");
  };

  const position = (trigger: HTMLElement) => {
    const tooltip = tooltipFor(trigger);
    if (!tooltip || !isOpen(tooltip)) return;
    const visual = window.visualViewport;
    const next = getTooltipPosition(
      trigger.getBoundingClientRect(),
      tooltip.getBoundingClientRect(),
      {
        left: visual?.offsetLeft ?? 0,
        top: visual?.offsetTop ?? 0,
        width: visual?.width ?? innerWidth,
        height: visual?.height ?? innerHeight
      }
    );
    tooltip.style.left = `${next.left}px`;
    tooltip.style.top = `${next.top}px`;
  };

  const close = (trigger: HTMLElement) => {
    const tooltip = tooltipFor(trigger);
    if (!tooltip) return;
    if (typeof tooltip.hidePopover === "function") {
      if (isOpen(tooltip)) tooltip.hidePopover();
    } else {
      tooltip.removeAttribute("data-open");
    }
    trigger.setAttribute("aria-expanded", "false");
    if (activeTrigger === trigger) activeTrigger = null;
    if (pinnedTrigger === trigger) pinnedTrigger = null;
  };

  const open = (trigger: HTMLElement) => {
    for (const item of triggers) if (item !== trigger) close(item);
    const tooltip = tooltipFor(trigger);
    if (!tooltip) return;
    if (typeof tooltip.showPopover === "function") {
      if (!isOpen(tooltip)) tooltip.showPopover();
    } else {
      tooltip.dataset.open = "";
    }
    activeTrigger = trigger;
    trigger.setAttribute("aria-expanded", "true");
    position(trigger);
  };

  for (const trigger of triggers) {
    const tooltip = tooltipFor(trigger);
    trigger.setAttribute("aria-expanded", "false");
    trigger.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse" && !pinnedTrigger) open(trigger);
    }, { signal: controller.signal });
    trigger.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && !pinnedTrigger && document.activeElement !== trigger) {
        close(trigger);
      }
    }, { signal: controller.signal });
    trigger.addEventListener("focus", () => {
      if (pinnedTrigger && pinnedTrigger !== trigger) close(pinnedTrigger);
      open(trigger);
    }, { signal: controller.signal });
    trigger.addEventListener("blur", () => {
      if (!pinnedTrigger && !trigger.matches(":hover")) close(trigger);
    }, { signal: controller.signal });
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      if (pinnedTrigger === trigger) {
        close(trigger);
      } else {
        pinnedTrigger = trigger;
        open(trigger);
      }
    }, { signal: controller.signal });
    tooltip?.addEventListener("toggle", (event) => {
      const opened = (event as Event & { newState?: string }).newState === "open";
      trigger.setAttribute("aria-expanded", String(opened));
      if (opened) {
        activeTrigger = trigger;
        position(trigger);
      } else {
        if (activeTrigger === trigger) activeTrigger = null;
        if (pinnedTrigger === trigger) pinnedTrigger = null;
      }
    }, { signal: controller.signal });
  }

  document.addEventListener("pointerdown", (event) => {
    if (!pinnedTrigger) return;
    const tooltip = tooltipFor(pinnedTrigger);
    const target = event.target;
    if (target instanceof Node && (pinnedTrigger.contains(target) || tooltip?.contains(target))) return;
    close(pinnedTrigger);
  }, { signal: controller.signal });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeTrigger) close(activeTrigger);
  }, { signal: controller.signal });

  const reposition = () => {
    if (positionFrame) return;
    positionFrame = requestAnimationFrame(() => {
      positionFrame = 0;
      if (activeTrigger) position(activeTrigger);
    });
  };
  addEventListener("resize", reposition, { passive: true, signal: controller.signal });
  document.addEventListener("scroll", reposition, {
    passive: true,
    capture: true,
    signal: controller.signal
  });
  window.visualViewport?.addEventListener("resize", reposition, {
    passive: true,
    signal: controller.signal
  });
  window.visualViewport?.addEventListener("scroll", reposition, {
    passive: true,
    signal: controller.signal
  });

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    section.classList.add("is-visible");
  } else {
    section.classList.add("model-podium-motion");
    if ("IntersectionObserver" in window) {
      let sectionIsVisible = false;
      let hasEntered = false;
      const syncMotion = () => {
        section.classList.toggle("is-active", sectionIsVisible && !document.hidden);
      };
      observer = new IntersectionObserver((entries) => {
        const entry = entries.find((item) => item.target === section);
        if (!entry) return;
        sectionIsVisible = entry.isIntersecting;
        if (sectionIsVisible && !hasEntered) {
          hasEntered = true;
          section.classList.add("is-visible");
        }
        syncMotion();
      }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
      observer.observe(section);
      document.addEventListener("visibilitychange", syncMotion, {
        signal: controller.signal
      });
    } else {
      enterFrame = requestAnimationFrame(() => requestAnimationFrame(() => {
        section.classList.add("is-visible", "is-active");
      }));
    }
  }

  return {
    destroy() {
      controller.abort();
      observer?.disconnect();
      if (enterFrame) cancelAnimationFrame(enterFrame);
      if (positionFrame) cancelAnimationFrame(positionFrame);
      for (const trigger of triggers) close(trigger);
    }
  };
}
