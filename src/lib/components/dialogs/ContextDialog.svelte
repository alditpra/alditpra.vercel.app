<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/ui/Icon.svelte";
  import { getAppState } from "$lib/state/context";
  import type { ContextItem } from "$lib/types/content";
  import { copyText } from "$lib/utils/clipboard";
  import { showModalDialog, syncDialogBodyLock } from "$lib/utils/dialog";
  import { countWords } from "$lib/utils/prompt";

  interface Props {
    item: ContextItem;
    onClose: () => void;
  }

  let { item, onClose }: Props = $props();
  let dialog: HTMLDialogElement;
  let closeNotified = false;

  const app = getAppState();

  onMount(() => {
    showModalDialog(dialog);
    return syncDialogBodyLock;
  });

  function close(): void {
    if (dialog.open) dialog.close();
  }

  function handleClose(): void {
    syncDialogBodyLock();
    if (closeNotified) return;
    closeNotified = true;
    onClose();
  }

  function handleCancel(event: Event): void {
    event.preventDefault();
    close();
  }

  function handleBackdropClick(event: MouseEvent): void {
    if (event.target === dialog) close();
  }

  async function copyContext(): Promise<void> {
    const copied = await copyText(item.context);
    app.showToast(copied ? "Konteks berhasil disalin" : "Konteks belum dapat disalin");
  }
</script>

<dialog
  bind:this={dialog}
  id="contextDialog"
  aria-labelledby="contextDialogTitle"
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleBackdropClick}
>
  <div class="dialog-shell">
    <div class="dialog-head">
      <div class="dialog-head__meta">
        <span>Konteks AI</span>
        <strong id="contextDialogMeta">{item.type} / {item.category} / {item.lang.toUpperCase()}</strong>
      </div>
      <button
        class="icon-btn"
        type="button"
        data-close-dialog
        aria-label="Tutup detail konteks AI"
        onclick={close}
      ><Icon name="close" /></button>
    </div>

    <div class="dialog-body" id="contextDialogBody">
      <p class="eyebrow">{item.type} · {item.category}</p>
      <h2 class="dialog-title" id="contextDialogTitle">{item.title}</h2>
      <p class="dialog-lede">{item.summary}</p>

      <div class="tags">
        {#each item.tags as tag (tag)}
          <span class="tag">{tag}</span>
        {/each}
      </div>

      <section class="context-viewer" aria-label="Isi konteks AI">
        <div class="panel-label">
          <span>Konteks lengkap</span>
          <span>{countWords(item.context)} kata · {item.lang.toUpperCase()}</span>
        </div>
        <pre class="prompt-code context-code" lang={item.lang}>{item.context}</pre>
      </section>

      <div class="dialog-actions">
        <button
          class="button button--primary"
          type="button"
          data-copy-context={item.id}
          onclick={copyContext}
        ><Icon name="copy" /> Salin konteks</button>
        <button
          class="button button--ghost"
          type="button"
          data-favorite-type="context"
          data-favorite-id={item.id}
          aria-label={`${app.isFavorite("context", item.id) ? "Hapus dari" : "Tambahkan ke"} favorit`}
          aria-pressed={app.isFavorite("context", item.id)}
          onclick={() => app.toggleFavorite("context", item.id)}
        ><Icon name="heart" /> {app.isFavorite("context", item.id) ? "Favorit" : "Favoritkan"}</button>
      </div>
    </div>
  </div>
</dialog>
