import { browser } from "$app/environment";

export function getMobileScrollSpyRootMargin(viewportHeight: number): string {
  const height = Math.max(1, Math.round(Number(viewportHeight) || 0));
  const topMargin = Math.round(height * 0.4);
  const bottomMargin = Math.max(0, height - topMargin - 1);
  return `-${topMargin}px 0px -${bottomMargin}px 0px`;
}

export function resolveDocumentEdgeSection(
  scrollY: number,
  viewportHeight: number,
  documentHeight: number,
  firstSectionId: string,
  lastSectionId: string
): string | null {
  if (scrollY <= 1) return firstSectionId;
  if (scrollY + viewportHeight >= documentHeight - 2) return lastSectionId;
  return null;
}

export function getHashTargetId(hash: string): string | null {
  if (!hash.startsWith("#") || hash.length < 2) return null;
  try {
    return decodeURIComponent(hash.slice(1)) || null;
  } catch {
    return null;
  }
}

export function isBeforeFirstTrackedSection(
  scrollY: number,
  viewportHeight: number,
  firstSectionTop: number
): boolean {
  const markerY = Math.max(0, Number(scrollY) || 0)
    + Math.max(1, Number(viewportHeight) || 0) * 0.4;
  return markerY < Math.max(0, Number(firstSectionTop) || 0);
}

export function resolveMarkerSection(
  markerY: number,
  sections: Array<{ id: string; top: number }>
): string | null {
  let active: string | null = null;
  for (const section of sections) {
    if (section.top > markerY) break;
    active = section.id;
  }
  return active;
}

export function restoreHashPosition(hash = browser ? location.hash : ""): void {
  if (!browser) return;
  const targetId = getHashTargetId(hash);
  const target = targetId ? document.getElementById(targetId) : null;
  if (!target) return;

  let attempts = 0;
  const restore = () => {
    target.scrollIntoView({ block: "start" });
    attempts += 1;
    if (attempts < 2) requestAnimationFrame(restore);
  };
  const start = () => requestAnimationFrame(restore);

  if (document.fonts?.ready) void document.fonts.ready.then(start, start);
  else start();
}

export function scrollSpy(
  sectionIds: string[],
  onActive: (sectionId: string | null) => void
): { destroy: () => void } {
  if (!browser) return { destroy() {} };

  const sections = sectionIds
    .map((id) => document.getElementById(id))
    .filter((section): section is HTMLElement => Boolean(section));
  if (!sections.length) return { destroy() {} };

  let frame = 0;
  let lastActive: string | null | undefined;

  const update = () => {
    frame = 0;
    const scrollTop = window.scrollY;
    const viewportHeight = window.innerHeight;
    const documentHeight = document.documentElement.scrollHeight;
    const firstTop = sections[0].offsetTop;
    let active: string | null;

    if (isBeforeFirstTrackedSection(scrollTop, viewportHeight, firstTop)) {
      active = null;
    } else {
      const edge = resolveDocumentEdgeSection(
        scrollTop,
        viewportHeight,
        documentHeight,
        sections[0].id,
        sections.at(-1)?.id ?? sections[0].id
      );
      const marker = scrollTop + viewportHeight * 0.4;
      active = edge ?? resolveMarkerSection(
        marker,
        sections.map((section) => ({ id: section.id, top: section.offsetTop }))
      );
    }

    if (active !== lastActive) {
      lastActive = active;
      onActive(active);
    }
  };

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule, { passive: true });
  schedule();

  return {
    destroy() {
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    }
  };
}
