<script lang="ts">
  import ContextCatalog from "$lib/components/catalog/ContextCatalog.svelte";
  import PromptCatalog from "$lib/components/catalog/PromptCatalog.svelte";
  import SavedCollection from "$lib/components/catalog/SavedCollection.svelte";
  import PageHead from "$lib/components/layout/PageHead.svelte";
  import Hero from "$lib/components/sections/Hero.svelte";
  import ModelPodium from "$lib/components/sections/ModelPodium.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead
  siteUrl={data.siteUrl}
  pathname="/"
  title="Alditpra, S.Kom., M.Kom. | Bisnis Digital & Solusi Teknologi"
  description={data.catalogData.profile.description}
  type="profile"
  profile={data.catalogData.profile}
/>

<main id="main">
  <Hero profile={data.catalogData.profile} />
  <ContextCatalog items={data.catalogData.contexts} />
  <PromptCatalog items={data.catalogData.prompts} />
  <ModelPodium podium={data.catalogData.modelPodium} />
  <SavedCollection />
</main>
