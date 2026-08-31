<script lang="ts">
  import { onMount, untrack } from "svelte";
  import "../app.css";
  import Ambient from "$lib/components/layout/Ambient.svelte";
  import Footer from "$lib/components/layout/Footer.svelte";
  import Header from "$lib/components/layout/Header.svelte";
  import MobileNav from "$lib/components/layout/MobileNav.svelte";
  import DialogHost from "$lib/components/dialogs/DialogHost.svelte";
  import { spotlight } from "$lib/actions/spotlight";
  import { initializePageTransitions } from "$lib/actions/page-transition";
  import { AppState } from "$lib/state/app.svelte";
  import { setAppState } from "$lib/state/context";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
  const app = setAppState(new AppState(untrack(() => data.catalogData)));
  initializePageTransitions();

  onMount(() => {
    app.initialize();
    const spotlightEffect = spotlight(document.documentElement);
    const syncRoute = () => app.syncFromUrl(new URL(location.href));
    addEventListener("popstate", syncRoute);
    document.documentElement.dataset.appState = "ready";

    return () => {
      removeEventListener("popstate", syncRoute);
      spotlightEffect.destroy();
      app.destroy();
    };
  });
</script>

<a class="skip-link" href="#main">Lewati ke konten</a>
<Ambient />
<Header />
<div class="page-transition" id="pageTransition">
  {@render children()}
</div>
<Footer />
<MobileNav />
<DialogHost />
