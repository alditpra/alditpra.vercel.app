import { browser } from "$app/environment";
import { pushState, replaceState } from "$app/navigation";
import { page } from "$app/state";
import type {
  CatalogData,
  EntityRoute,
  EntityType,
  Palette
} from "$lib/types/content";
import { getEntity, getValidEntityKeys } from "$lib/utils/catalog";
import { readEntityRoute, writeEntityRoute } from "$lib/utils/routes";
import {
  readStoredArray,
  readStoredString,
  sanitizeEntityKeys,
  writeStoredArray
} from "$lib/utils/storage";

export const PALETTES = ["lime", "cyan", "violet", "coral"] as const;

export const PALETTE_META: Record<Palette, { label: string; color: string }> = {
  lime: { label: "Lime", color: "#080a11" },
  cyan: { label: "Cyan", color: "#051014" },
  violet: { label: "Violet", color: "#0d0915" },
  coral: { label: "Coral", color: "#13090d" }
};

export function migratePalette(value: string | null): Palette {
  const migrated = value === "dark" ? "lime" : value === "light" ? "cyan" : value;
  return PALETTES.includes(migrated as Palette) ? migrated as Palette : "lime";
}

export function getNextPalette(value: string | null): Palette {
  const current = migratePalette(value);
  const index = PALETTES.indexOf(current);
  return PALETTES[(index + 1) % PALETTES.length];
}

function relativeUrl(url: URL): string {
  return `${url.pathname}${url.search}${url.hash}`;
}

export function hasEntityDialogMarker(
  state: App.PageState,
  route: EntityRoute | null
): boolean {
  const marker = state.orbitEntityDialog;
  return Boolean(
    marker
    && route
    && marker.type === route.type
    && marker.id === route.id
  );
}

export function withoutEntityDialogMarker(state: App.PageState): App.PageState {
  const next = { ...state };
  delete next.orbitEntityDialog;
  return next;
}

export class AppState {
  favorites = $state<string[]>([]);
  palette = $state<Palette>("lime");
  activeEntity = $state<EntityRoute | null>(null);
  searchOpen = $state(false);
  clearDialogOpen = $state(false);
  toast = $state("");

  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private themeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(readonly data: CatalogData) {}

  initialize(): void {
    if (!browser) return;

    const validKeys = getValidEntityKeys(this.data);
    this.favorites = sanitizeEntityKeys(
      readStoredArray("orbit-favorites"),
      validKeys,
      200
    );
    this.palette = migratePalette(
      readStoredString("orbit-palette") || readStoredString("orbit-theme")
    );
    this.applyPalette();
    this.syncFromUrl(new URL(location.href));
  }

  isFavorite(type: EntityType, id: string): boolean {
    return this.favorites.includes(`${type}:${id}`);
  }

  toggleFavorite(type: EntityType, id: string): void {
    const key = `${type}:${id}`;
    if (!getEntity(this.data, type, id)) return;

    const existed = this.favorites.includes(key);
    this.favorites = existed
      ? this.favorites.filter((item) => item !== key)
      : [key, ...this.favorites].slice(0, 200);
    writeStoredArray("orbit-favorites", this.favorites);
    this.showToast(existed ? "Dihapus dari favorit" : "Ditambahkan ke favorit");
  }

  clearLocal(): void {
    this.favorites = [];
    writeStoredArray("orbit-favorites", []);
    this.clearDialogOpen = false;
    this.showToast("Semua favorit dihapus");
  }

  openEntity(type: EntityType, id: string): void {
    if (!browser || !getEntity(this.data, type, id)) return;

    const current = readEntityRoute(new URL(location.href));
    if (current?.type === type && current.id === id) {
      this.activeEntity = current;
      return;
    }

    const next = writeEntityRoute(new URL(location.href), type, id);
    pushState(relativeUrl(next), {
      ...withoutEntityDialogMarker(page.state),
      orbitEntityDialog: { type, id }
    });
    this.activeEntity = { type, id };
  }

  closeEntity(): void {
    if (browser) {
      const current = new URL(location.href);
      const route = readEntityRoute(current);
      if (hasEntityDialogMarker(page.state, route)) {
        this.activeEntity = null;
        history.back();
        return;
      }

      const next = writeEntityRoute(current, null, null);
      replaceState(
        relativeUrl(next),
        withoutEntityDialogMarker(page.state)
      );
    }
    this.activeEntity = null;
  }

  syncFromUrl(url: URL): void {
    const route = readEntityRoute(url);
    if (route && !getEntity(this.data, route.type, route.id)) {
      if (browser) {
        const cleaned = writeEntityRoute(url, null, null);
        replaceState(
          relativeUrl(cleaned),
          withoutEntityDialogMarker(page.state)
        );
      }
      this.activeEntity = null;
      return;
    }

    this.activeEntity = route;
  }

  openSearch(): void {
    this.searchOpen = true;
  }

  closeSearch(): void {
    this.searchOpen = false;
  }

  cyclePalette(bounds?: DOMRect): void {
    this.palette = getNextPalette(this.palette);
    if (browser) {
      try {
        localStorage.setItem("orbit-palette", this.palette);
        localStorage.removeItem("orbit-theme");
      } catch {
        // The palette still changes when storage is unavailable.
      }
      this.applyPalette();
      this.animateTheme(bounds);
    }
  }

  applyPalette(): void {
    if (!browser) return;
    document.documentElement.dataset.theme = this.palette;
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", PALETTE_META[this.palette].color);
  }

  showToast(message: string): void {
    this.toast = message;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toast = "";
      this.toastTimer = null;
    }, 2400);
  }

  destroy(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.themeTimer) clearTimeout(this.themeTimer);
  }

  private animateTheme(bounds?: DOMRect): void {
    if (!browser || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const originX = bounds ? bounds.left + bounds.width / 2 : innerWidth - 36;
    const originY = bounds ? bounds.top + bounds.height / 2 : 36;
    root.style.setProperty("--theme-origin-x", `${originX}px`);
    root.style.setProperty("--theme-origin-y", `${originY}px`);
    root.classList.remove("is-theme-changing");
    void root.offsetWidth;
    root.classList.add("is-theme-changing");
    if (this.themeTimer) clearTimeout(this.themeTimer);
    this.themeTimer = setTimeout(() => {
      root.classList.remove("is-theme-changing");
      this.themeTimer = null;
    }, 760);
  }
}
