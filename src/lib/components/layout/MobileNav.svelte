<script lang="ts">
  import { base } from "$app/paths";
  import { page } from "$app/state";
  import { afterNavigate, replaceState } from "$app/navigation";
  import Icon from "$lib/components/ui/Icon.svelte";
  import { restoreHashPosition, scrollSpy } from "$lib/actions/scroll-spy";
  import { getAppState } from "$lib/state/context";
  import type { NavigationItem } from "$lib/types/content";
  import type { IconName } from "$lib/ui/icons";
  import { onDestroy } from "svelte";

  const app = getAppState();
  const navigation = [...app.data.navigation]
    .filter((item) => item.mobile)
    .sort((left, right) => (left.mobileOrder ?? 99) - (right.mobileOrder ?? 99));
  const primaryNavigation = navigation.slice(0, 3);
  const overflowNavigation = navigation.slice(3);
  const homeHref = `${base}/`;
  const isHome = $derived(page.url.pathname === homeHref);
  let activeSection = $state<string | null>(null);
  let moreMenu: HTMLDetailsElement | undefined = $state();
  const overflowActive = $derived(overflowNavigation.some((item) => isCurrent(item)));

  function iconName(value: string): IconName {
    return value as IconName;
  }

  function hrefFor(item: NavigationItem): string {
    if (item.target.startsWith("/#")) {
      return isHome ? item.target.slice(1) : `${homeHref}${item.target.slice(1)}`;
    }
    return item.target === "/" ? homeHref : `${base}${item.target}`;
  }

  function scrollTarget(item: NavigationItem): string | null {
    return isHome && item.target.startsWith("/#") ? item.id : null;
  }

  function isCurrent(item: NavigationItem): boolean {
    if (isHome) return activeSection === item.id;
    return !item.target.startsWith("/#") && page.url.pathname === `${base}${item.target}`;
  }

  function handleClick(event: MouseEvent, item: NavigationItem): void {
    closeMoreMenu();
    const targetId = scrollTarget(item);
    if (!targetId) return;
    event.preventDefault();
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    document.getElementById(targetId)?.scrollIntoView({ behavior });
    activeSection = targetId;
    replaceState(`#${targetId}`, { ...page.state });
  }

  function closeMoreMenu(): void {
    if (moreMenu?.open) moreMenu.open = false;
  }

  function handleDocumentClick(event: MouseEvent): void {
    const target = event.target;
    if (!moreMenu?.open || !(target instanceof Node) || moreMenu.contains(target)) return;
    closeMoreMenu();
  }

  function handleDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !moreMenu?.open) return;
    const ownsFocus = moreMenu.contains(document.activeElement);
    closeMoreMenu();
    if (ownsFocus) {
      event.preventDefault();
      moreMenu.querySelector<HTMLElement>("summary")?.focus();
    }
  }

  let spyEffect: { destroy: () => void } | null = null;
  let setupFrame = 0;

  afterNavigate(() => {
    closeMoreMenu();
    spyEffect?.destroy();
    spyEffect = null;
    if (setupFrame) cancelAnimationFrame(setupFrame);
    activeSection = null;
    if (!isHome) return;

    setupFrame = requestAnimationFrame(() => {
      setupFrame = 0;
      spyEffect = scrollSpy(
        navigation.flatMap((item) => scrollTarget(item) ? [item.id] : []),
        (sectionId) => activeSection = sectionId
      );
      restoreHashPosition();
    });
  });

  onDestroy(() => {
    spyEffect?.destroy();
    if (setupFrame) cancelAnimationFrame(setupFrame);
  });
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleDocumentKeydown} />

<nav class="mobile-nav" aria-label="Navigasi mobile">
  {#each primaryNavigation as item (item.id)}
    <a
      class="mobile-nav__item"
      href={hrefFor(item)}
      data-mobile-primary
      data-nav-id={item.id}
      data-scroll={scrollTarget(item) ?? undefined}
      aria-current={isCurrent(item) ? "location" : undefined}
      onclick={(event) => handleClick(event, item)}
    >
      <Icon name={iconName(item.icon)} />
      {item.mobileLabel}
    </a>
  {/each}

  <details class="mobile-nav__more" bind:this={moreMenu}>
    <summary
      class="mobile-nav__item"
      data-mobile-more
      aria-current={overflowActive ? "location" : undefined}
      aria-label="Buka navigasi lainnya"
    >
      <Icon name="more" />
      <span>Lainnya</span>
    </summary>
    <div class="mobile-nav__more-menu">
      {#each overflowNavigation as item (item.id)}
        <a
          class="mobile-nav__more-link"
          href={hrefFor(item)}
          data-nav-id={item.id}
          data-scroll={scrollTarget(item) ?? undefined}
          aria-current={isCurrent(item) ? "location" : undefined}
          onclick={(event) => handleClick(event, item)}
        >
          <Icon name={iconName(item.icon)} />
          <span>{item.mobileLabel}</span>
        </a>
      {/each}
    </div>
  </details>
</nav>
