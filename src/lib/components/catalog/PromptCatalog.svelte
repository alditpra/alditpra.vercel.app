<script lang="ts">
  import CategoryFilters from "$lib/components/catalog/CategoryFilters.svelte";
  import PromptCard from "$lib/components/catalog/PromptCard.svelte";
  import Icon from "$lib/components/ui/Icon.svelte";
  import type { PromptItem } from "$lib/types/content";
  import { filterPrompts } from "$lib/utils/catalog";

  const PAGE_SIZE = 4;
  let { items }: { items: PromptItem[] } = $props();
  let query = $state("");
  let activeCategory = $state("Semua");
  let visibleCount = $state(PAGE_SIZE);

  const filtered = $derived(filterPrompts(items, activeCategory, query));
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

<section class="section shell" id="prompt-lab">
  <div class="section-head">
    <div>
      <p class="section-kicker">02 / Perangkat berpikir</p>
      <h2 class="section-title">Prompt Lab</h2>
    </div>
    <p class="section-note">Cari prompt, sesuaikan variabel, tinjau hasilnya, lalu salin dalam satu alur.</p>
  </div>

  <div class="toolbar">
    <label class="inline-search">
      <span class="sr-only">Cari prompt</span>
      <Icon name="search" />
      <input
        id="promptSearch"
        type="search"
        placeholder="Cari fungsi atau kata kunci…"
        autocomplete="off"
        value={query}
        oninput={(event) => updateQuery(event.currentTarget.value)}
      />
    </label>
    <div class="catalog-controls">
      <CategoryFilters {items} active={activeCategory} catalogType="prompt" gridId="promptGrid" onSelect={selectCategory} />
    </div>
  </div>

  <div class="results-meta">
    <span id="promptResultMeta" aria-live="polite">Menampilkan {visible.length} dari {filtered.length} prompt</span>
    <span>Pilihan tampil lebih dulu</span>
  </div>

  <div class="prompt-grid" id="promptGrid">
    {#each visible as prompt (prompt.id)}
      <PromptCard {prompt} />
    {:else}
      <div class="empty-state">
        <strong>Prompt tidak ditemukan.</strong>
        Coba kata kunci atau kategori lain.
      </div>
    {/each}
  </div>

  <noscript>
    <div class="noscript-catalog" aria-label="Daftar prompt">
      <p>JavaScript nonaktif. Prompt tetap dapat dibaca dan disalin secara manual; builder variabel memerlukan JavaScript.</p>
      <div class="noscript-list">
        {#each items as prompt}
          <details>
            <summary><span><strong>{prompt.title}</strong><small>{prompt.category}</small></span></summary>
            <p>{prompt.summary}</p>
            <pre>{prompt.prompt}</pre>
          </details>
        {/each}
      </div>
    </div>
  </noscript>

  <div class="catalog-more">
    <button
      class="button button--ghost"
      type="button"
      id="promptLoadMore"
      hidden={remaining === 0}
      aria-label={`Muat ${Math.min(PAGE_SIZE, remaining)} dari ${remaining} prompt tersisa`}
      onclick={() => visibleCount += PAGE_SIZE}
    >Muat {Math.min(PAGE_SIZE, remaining)} lainnya</button>
  </div>
</section>
