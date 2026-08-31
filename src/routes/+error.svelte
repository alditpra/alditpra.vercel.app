<script lang="ts">
  import { base } from "$app/paths";

  let { status }: { status: number } = $props();
</script>

<svelte:head>
  <title>{status} · Halaman tidak ditemukan</title>
  <meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main id="main">
  <section class="section section--page shell error-page">
    <p class="section-kicker">{status} / Orbit tersesat</p>
    <h1 class="section-title">Halaman tidak ditemukan.</h1>
    <p class="error-page__lede">Tautannya mungkin berubah atau halaman yang dicari sudah tidak tersedia.</p>
    <a class="button button--primary" href={`${base}/`}>Kembali ke beranda</a>
  </section>
</main>

<style>
  .error-page {
    display: grid;
    min-height: 70vh;
    align-content: center;
    justify-items: start;
  }

  .error-page__lede {
    max-width: 560px;
    margin: 24px 0;
    color: var(--muted);
  }
</style>
