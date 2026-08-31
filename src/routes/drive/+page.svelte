<script lang="ts">
  import DriveBrowser from "$lib/components/drive/DriveBrowser.svelte";
  import PageHead from "$lib/components/layout/PageHead.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead
  siteUrl={data.siteUrl}
  pathname="/drive/"
  title="Google Drive · Alditpra, S.Kom., M.Kom."
  description="Materi kuliah, publikasi, template, dan dokumen akademik pilihan."
  type="website"
  profile={data.catalogData.profile}
/>

<main id="main">
  <DriveBrowser drive={data.catalogData.drive} />
</main>
