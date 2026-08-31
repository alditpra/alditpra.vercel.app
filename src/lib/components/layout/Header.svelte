<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { base } from "$app/paths";
  import { page } from "$app/state";
  import Icon from "$lib/components/ui/Icon.svelte";
  import {
    getNextPalette,
    PALETTE_META
  } from "$lib/state/app.svelte";
  import { getAppState } from "$lib/state/context";
  import type { NavigationItem } from "$lib/types/content";
  import { onDestroy, onMount } from "svelte";

  const app = getAppState();
  const profile = app.data.profile;
  const navigation = [...app.data.navigation]
    .filter((item) => item.desktop)
    .sort((left, right) => left.order - right.order);
  const homeHref = `${base}/`;
  const isHome = $derived(page.url.pathname === homeHref);
  const isDrive = $derived(page.url.pathname === `${base}/drive/`);
  const paletteLabel = $derived(PALETTE_META[app.palette].label);
  const nextPaletteLabel = $derived(PALETTE_META[getNextPalette(app.palette)].label);
  let shortcutLabel = $state("Ctrl K");
  let themeButton: HTMLButtonElement;
  let showAvatarMark = $state(false);
  let avatarObserver: IntersectionObserver | null = null;
  let avatarSetupFrame = 0;

  function observeHeroAvatar(): void {
    avatarObserver?.disconnect();
    avatarObserver = null;

    const heroAvatar = document.querySelector<HTMLElement>(".profile-orbit__portrait");
    if (!heroAvatar) {
      showAvatarMark = true;
      return;
    }

    // Keep the initial mark while the mobile portrait is still below the fold.
    showAvatarMark = false;
    if (!("IntersectionObserver" in window)) return;

    const headerOffset = 74;
    avatarObserver = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      showAvatarMark = !entry.isIntersecting
        && entry.boundingClientRect.bottom <= headerOffset;
    }, {
      rootMargin: `-${headerOffset}px 0px 0px`,
      threshold: [0, .01]
    });
    avatarObserver.observe(heroAvatar);
  }

  function hrefFor(item: NavigationItem): string {
    if (item.target === "/") return homeHref;
    if (item.target.startsWith("/#")) {
      return isHome ? item.target.slice(1) : `${homeHref}${item.target.slice(1)}`;
    }
    return `${base}${item.target}`;
  }

  function isCurrent(item: NavigationItem): boolean {
    if (isHome) return item.id === "beranda";
    return !item.target.startsWith("/#") && page.url.pathname === `${base}${item.target}`;
  }

  function handleGlobalShortcut(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const isTyping = target instanceof HTMLInputElement
      || target instanceof HTMLTextAreaElement
      || target?.isContentEditable;
    const isCommandK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
    const isSlash = event.key === "/" && !isTyping && !isDrive;

    if (!isCommandK && !isSlash) return;
    event.preventDefault();
    app.openSearch();
  }

  function preloadSearch(): void {
    void import("$lib/components/dialogs/SearchDialog.svelte");
  }

  afterNavigate(() => {
    if (avatarSetupFrame) cancelAnimationFrame(avatarSetupFrame);
    avatarSetupFrame = requestAnimationFrame(() => {
      avatarSetupFrame = 0;
      observeHeroAvatar();
    });
  });

  onMount(() => {
    const platform = navigator.platform || navigator.userAgent || "";
    shortcutLabel = /Mac|iPhone|iPad|iPod/i.test(platform) ? "⌘K" : "Ctrl K";
  });

  onDestroy(() => {
    avatarObserver?.disconnect();
    if (avatarSetupFrame) cancelAnimationFrame(avatarSetupFrame);
  });
</script>

<svelte:window onkeydown={handleGlobalShortcut} />

<div class="topbar-wrap">
  <header class="topbar shell">
    <a class="brand" href={homeHref} aria-label={`${profile.name}, kembali ke beranda`}>
      <span
        class:brand__mark--avatar={showAvatarMark}
        class="brand__mark"
        data-mark-state={showAvatarMark ? "avatar" : "initial"}
        aria-hidden="true"
      >
        <span class="brand__initial">A</span>
        <img class="brand__avatar" src={`${base}/profile-cat.png`} alt="" width="208" height="208" />
      </span>
      <span>{profile.name}</span>
    </a>

    <nav class="desktop-nav" aria-label="Navigasi utama">
      {#each navigation as item (item.id)}
        <a
          href={hrefFor(item)}
          data-nav-id={item.id}
          aria-current={isCurrent(item) ? "page" : undefined}
        >{item.desktopLabel}</a>
      {/each}
    </nav>

    <div class="topbar__actions">
      <button
        class="search-trigger"
        type="button"
        data-open-search
        onpointerenter={preloadSearch}
        onfocus={preloadSearch}
        onclick={() => app.openSearch()}
      >
        <span>
          <Icon name="search" />
          Cari sesuatu
        </span>
        <span class="key" data-shortcut-key>{shortcutLabel}</span>
      </button>
      <button
        class="icon-btn theme-picker"
        type="button"
        id="themeToggle"
        bind:this={themeButton}
        aria-label={`Palet ${paletteLabel}. Ganti ke ${nextPaletteLabel}.`}
        title={`Palet ${paletteLabel} · berikutnya ${nextPaletteLabel}`}
        onclick={() => app.cyclePalette(themeButton.getBoundingClientRect())}
      >
        <svg id="themeIcon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
          <circle class="theme-picker__halo" cx="12" cy="12" r="8.5" fill="currentColor" stroke="none"></circle>
          <circle class="theme-picker__core" cx="12" cy="12" r="3.4" fill="currentColor" stroke="none"></circle>
          <path d="M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4"></path>
        </svg>
      </button>
      <button
        class="icon-btn search-icon-trigger"
        type="button"
        data-open-search
        onpointerenter={preloadSearch}
        onfocus={preloadSearch}
        onclick={() => app.openSearch()}
        aria-label="Buka pencarian"
      >
        <Icon name="search" />
      </button>
    </div>
  </header>
</div>
