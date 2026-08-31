<script lang="ts">
  import type { Profile } from "$lib/types/content";
  import { buildMetadata } from "$lib/utils/metadata";

  interface Props {
    siteUrl: string;
    pathname: string;
    title: string;
    description: string;
    type: "profile" | "website";
    profile: Profile;
  }

  let props: Props = $props();
  const metadata = $derived(buildMetadata(props));
  const structuredData = $derived(JSON.stringify(metadata.jsonLd).replace(/</g, "\\u003c"));
</script>

<svelte:head>
  <title>{metadata.title}</title>
  <meta name="description" content={metadata.description} />
  <meta name="author" content={props.profile.name} />
  <meta name="robots" content={metadata.robots} />
  <link rel="canonical" href={metadata.canonical} />
  <meta property="og:locale" content="id_ID" />
  <meta property="og:type" content={metadata.type} />
  <meta property="og:site_name" content={metadata.siteName} />
  <meta property="og:title" content={metadata.title} />
  <meta property="og:description" content={metadata.description} />
  <meta property="og:url" content={metadata.canonical} />
  <meta property="og:image" content={metadata.socialImage} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={metadata.imageAlt} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={metadata.title} />
  <meta name="twitter:description" content={metadata.description} />
  <meta name="twitter:image" content={metadata.socialImage} />
  {@html `<script type="application/ld+json">${structuredData}<\/script>`}
</svelte:head>
