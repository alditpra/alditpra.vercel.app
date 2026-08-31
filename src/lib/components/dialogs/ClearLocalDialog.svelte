<script lang="ts">
  import { onDestroy, tick } from "svelte";
  import { getAppState } from "$lib/state/context";
  import { showModalDialog, syncDialogBodyLock } from "$lib/utils/dialog";

  const app = getAppState();
  let dialog: HTMLDialogElement | undefined = $state();
  let cancelButton: HTMLButtonElement | undefined = $state();

  function cancel(): void {
    if (dialog?.open) dialog.close();
    app.clearDialogOpen = false;
  }

  function confirm(): void {
    if (dialog?.open) dialog.close();
    app.clearLocal();
  }

  function handleClose(): void {
    app.clearDialogOpen = false;
    syncDialogBodyLock();
  }

  function handleCancel(): void {
    app.clearDialogOpen = false;
  }

  function handleBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) cancel();
  }

  $effect(() => {
    const shouldOpen = app.clearDialogOpen;
    const currentDialog = dialog;
    if (!currentDialog) return;

    if (shouldOpen && !currentDialog.open) {
      showModalDialog(currentDialog);
      void tick().then(() => cancelButton?.focus());
    } else if (!shouldOpen && currentDialog.open) {
      currentDialog.close();
    }
  });

  onDestroy(syncDialogBodyLock);
</script>

<dialog
  class="confirm-dialog"
  id="clearLocalDialog"
  aria-labelledby="clearLocalDialogTitle"
  aria-describedby="clearLocalDialogDescription"
  bind:this={dialog}
  oncancel={handleCancel}
  onclose={handleClose}
  onclick={handleBackdrop}
>
  <div class="dialog-shell confirm-dialog__shell">
    <div class="dialog-body">
      <p class="eyebrow">Koleksi lokal</p>
      <h2 class="confirm-dialog__title" id="clearLocalDialogTitle">Hapus semua favorit?</h2>
      <p class="dialog-lede" id="clearLocalDialogDescription">Semua favorit yang tersimpan di browser ini akan dihapus. Tindakan ini tidak memengaruhi materi sumber.</p>
      <div class="dialog-actions">
        <button class="button button--danger" type="button" data-confirm-clear onclick={confirm}>Ya, hapus</button>
        <button class="button button--ghost" type="button" bind:this={cancelButton} onclick={cancel}>Batal</button>
      </div>
    </div>
  </div>
</dialog>
