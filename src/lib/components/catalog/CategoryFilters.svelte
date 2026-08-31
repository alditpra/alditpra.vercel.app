<script lang="ts">
  import { getCategoryLayout } from "$lib/utils/catalog";

  interface Props {
    items: Array<{ category: string }>;
    active: string;
    catalogType: "context" | "prompt";
    gridId: string;
    onSelect: (category: string) => void;
  }

  let { items, active, catalogType, gridId, onSelect }: Props = $props();
  let overflowDetails: HTMLDetailsElement | undefined = $state();
  const layout = $derived(getCategoryLayout(items, active));

  function choose(event: MouseEvent, category: string): void {
    onSelect(category);
    (event.currentTarget as HTMLElement).closest("details")?.removeAttribute("open");
  }

  function handleDocumentClick(event: MouseEvent): void {
    const details = overflowDetails;
    const target = event.target;
    if (!details?.open || !(target instanceof Node) || details.contains(target)) return;
    details.open = false;
  }

  function handleDocumentKeydown(event: KeyboardEvent): void {
    const details = overflowDetails;
    if (event.key !== "Escape" || !details?.open) return;

    const ownsFocus = details.contains(document.activeElement);
    details.open = false;
    if (ownsFocus) {
      event.preventDefault();
      details.querySelector<HTMLElement>("summary")?.focus();
    }
  }
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleDocumentKeydown} />

<div class="chips" id={`${catalogType}Filters`} role="group" aria-label={`Filter kategori ${catalogType === "context" ? "konteks AI" : "prompt"}`}>
  <button
    class="chip"
    type="button"
    data-context-filter={catalogType === "context" ? "Semua" : undefined}
    data-prompt-filter={catalogType === "prompt" ? "Semua" : undefined}
    aria-pressed={active === "Semua"}
    aria-controls={gridId}
    onclick={(event) => choose(event, "Semua")}
  >
    <span>Semua</span><span class="chip__count">{items.length}</span>
  </button>

  {#each layout.visible as category (category.name)}
    <button
      class="chip"
      type="button"
      data-context-filter={catalogType === "context" ? category.name : undefined}
      data-prompt-filter={catalogType === "prompt" ? category.name : undefined}
      aria-pressed={active === category.name}
      aria-controls={gridId}
      onclick={(event) => choose(event, category.name)}
    >
      <span>{category.name}</span><span class="chip__count">{category.count}</span>
    </button>
  {/each}

  {#if layout.overflow.length}
    <details class="category-more" bind:this={overflowDetails}>
      <summary class="chip category-more__summary" aria-label={`Tampilkan ${layout.overflow.length} kategori lainnya`}>
        <span>Lainnya</span><span class="chip__count">+{layout.overflow.length}</span>
      </summary>
      <div class="category-more__menu" role="group" aria-label="Kategori lainnya">
        {#each layout.overflow as category (category.name)}
          <button
            class="chip"
            type="button"
            data-context-filter={catalogType === "context" ? category.name : undefined}
            data-prompt-filter={catalogType === "prompt" ? category.name : undefined}
            aria-pressed={active === category.name}
            aria-controls={gridId}
            onclick={(event) => choose(event, category.name)}
          >
            <span>{category.name}</span><span class="chip__count">{category.count}</span>
          </button>
        {/each}
      </div>
    </details>
  {/if}
</div>
