<script lang="ts">
  import { onDestroy, tick } from "svelte";
  import Icon from "$lib/components/ui/Icon.svelte";
  import { getAppState } from "$lib/state/context";
  import type { EntityType } from "$lib/types/content";
  import { searchCatalogs, type CatalogEntity } from "$lib/utils/catalog";
  import { showModalDialog, syncDialogBodyLock } from "$lib/utils/dialog";

  const app = getAppState();
  const resultIcons: Record<EntityType, "context" | "prompt"> = {
    context: "context",
    prompt: "prompt"
  };

  let dialog: HTMLDialogElement | undefined = $state();
  let searchInput: HTMLInputElement | undefined = $state();
  let query = $state("");
  let activeIndex = $state(0);
  const results = $derived(searchCatalogs(app.data, query));

  function resultSubtitle(result: CatalogEntity): string {
    if (result.type === "context") {
      return `${result.item.type} · ${result.item.category} · ${result.item.summary}`;
    }

    return `Prompt · ${result.item.category} · ${result.item.summary}`;
  }

  function closeSearch(): void {
    if (dialog?.open) dialog.close();
    app.closeSearch();
  }

  function handleClose(): void {
    app.closeSearch();
    syncDialogBodyLock();
  }

  function handleCancel(): void {
    app.closeSearch();
  }

  function handleBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) closeSearch();
  }

  function openResult(result: CatalogEntity): void {
    closeSearch();
    app.openEntity(result.type, result.item.id);
  }

  function resultButtons(): HTMLButtonElement[] {
    return dialog
      ? [...dialog.querySelectorAll<HTMLButtonElement>(".search-result")]
      : [];
  }

  function moveSelection(event: KeyboardEvent, direction: 1 | -1): void {
    if (!results.length) return;
    event.preventDefault();

    const buttons = resultButtons();
    const focusedIndex = buttons.findIndex((button) => button === document.activeElement);
    activeIndex = focusedIndex < 0
      ? direction === 1 ? 0 : results.length - 1
      : (focusedIndex + direction + results.length) % results.length;
    buttons[activeIndex]?.focus();
  }

  function handleDialogKeydown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") {
      moveSelection(event, 1);
      return;
    }

    if (event.key === "ArrowUp") {
      moveSelection(event, -1);
      return;
    }

    if (event.key === "Enter" && event.target === searchInput && results.length) {
      event.preventDefault();
      openResult(results[activeIndex] ?? results[0]);
    }
  }

  $effect(() => {
    const shouldOpen = app.searchOpen;
    const currentDialog = dialog;
    if (!currentDialog) return;

    if (shouldOpen && !currentDialog.open) {
      query = "";
      activeIndex = 0;
      showModalDialog(currentDialog);
      void tick().then(() => searchInput?.focus());
    } else if (!shouldOpen && currentDialog.open) {
      currentDialog.close();
    }
  });

  $effect(() => {
    results.length;
    activeIndex = 0;
  });

  onDestroy(syncDialogBodyLock);
</script>

<dialog
  class="search-dialog"
  id="searchDialog"
  aria-label="Pencarian global"
  bind:this={dialog}
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleBackdrop}
  onkeydown={handleDialogKeydown}
>
  <div class="dialog-shell">
    <div class="search-box">
      <Icon name="search" />
      <input
        id="globalSearchInput"
        type="search"
        placeholder="Cari konteks AI atau prompt…"
        autocomplete="off"
        aria-controls="globalSearchResults"
        bind:this={searchInput}
        bind:value={query}
      />
      <button class="icon-btn" type="button" aria-label="Tutup pencarian" onclick={closeSearch}>
        <Icon name="close" />
      </button>
    </div>
    <div class="search-results" id="globalSearchResults" aria-label="Hasil pencarian">
      {#each results as result, index (`${result.type}:${result.item.id}`)}
        <button
          class="search-result"
          id={`search-result-${index}`}
          type="button"
          data-search-open={`${result.type}:${result.item.id}`}
          onpointerenter={() => activeIndex = index}
          onfocus={() => activeIndex = index}
          onclick={() => openResult(result)}
        >
          <span class="search-result__icon"><Icon name={resultIcons[result.type]} /></span>
          <span class="search-result__text">
            <strong>{result.item.title}</strong>
            <span>{resultSubtitle(result)}</span>
          </span>
          <span class="arrow-circle"><Icon name="arrow" /></span>
        </button>
      {:else}
        <div class="empty-state">
          <strong>Tidak ada hasil yang cocok.</strong>
          Coba gunakan istilah yang lebih singkat.
        </div>
      {/each}
    </div>
    <div class="search-hint">Enter untuk membuka · Esc untuk menutup · Semua pencarian berjalan lokal</div>
  </div>
</dialog>
