<script lang="ts">
  import CategoryFilters from "$lib/components/catalog/CategoryFilters.svelte";
  import ContextCard from "$lib/components/catalog/ContextCard.svelte";
  import Icon from "$lib/components/ui/Icon.svelte";
  import type { ContextItem } from "$lib/types/content";
  import { filterContexts } from "$lib/utils/catalog";

  const PAGE_SIZE = 4;
  let { items }: { items: ContextItem[] } = $props();
  let query = $state("");
  let activeCategory = $state("Semua");
  let visibleCount = $state(PAGE_SIZE);

  const filtered = $derived(filterContexts(items, activeCategory, query));
  const visible = $derived(filtered.slice(0, visibleCount));
  const remaining = $derived(Math.max(0, filtered.length - visible.length));

  function selectCategory(category: string): void {
    activeCategory = category;
    visibleCount = PAGE_SIZE;
  }

  function updateQuery(value: string): void {
    query = value;
    visibleCount = PAGE_SIZE;
  }
</script>

<section class="section shell context-library" id="ai-context">
  <div class="section-head">
    <div>
      <p class="section-kicker">01 / Pustaka konteks AI</p>
      <h2 class="section-title">AI Context</h2>
    </div>
    <p class="section-note">Konteks siap pakai untuk mengatur peran, pola berpikir, dan standar jawaban AI.</p>
  </div>

  <div class="toolbar">
    <label class="inline-search">
      <span class="sr-only">Cari konteks AI</span>
      <Icon name="search" />
      <input
        id="contextSearch"
        type="search"
        placeholder="Cari fungsi atau kata kunci…"
        autocomplete="off"
        value={query}
        oninput={(event) => updateQuery(event.currentTarget.value)}
      />
    </label>
    <div class="catalog-controls">
      <CategoryFilters {items} active={activeCategory} catalogType="context" gridId="contextGrid" onSelect={selectCategory} />
    </div>
  </div>

  <div class="results-meta">
    <span id="contextResultMeta" aria-live="polite">Menampilkan {visible.length} dari {filtered.length} konteks</span>
    <span>Pilihan tampil lebih dulu</span>
  </div>

  <div class="context-grid" id="contextGrid">
    {#each visible as item (item.id)}
      <ContextCard {item} />
    {:else}
      <div class="empty-state">
        <strong>Konteks tidak ditemukan.</strong>
        Coba kata kunci atau kategori lain.
      </div>
    {/each}
  </div>

  <noscript>
    <div class="noscript-catalog" aria-label="Daftar konteks AI">
      <p>JavaScript nonaktif. Seluruh konteks tetap dapat dibaca dan disalin secara manual.</p>
      <div class="noscript-list">
        {#each items as item}
          <details>
            <summary><span><strong>{item.title}</strong><small>{item.type} · {item.category}</small></span></summary>
            <p>{item.summary}</p>
            <pre lang={item.lang}>{item.context}</pre>
          </details>
        {/each}
      </div>
    </div>
  </noscript>

  <div class="catalog-more">
    <button
      class="button button--ghost"
      type="button"
      id="contextLoadMore"
      hidden={remaining === 0}
      aria-label={`Muat ${Math.min(PAGE_SIZE, remaining)} dari ${remaining} konteks tersisa`}
      onclick={() => visibleCount += PAGE_SIZE}
    >Muat {Math.min(PAGE_SIZE, remaining)} lainnya</button>
  </div>
</section>
