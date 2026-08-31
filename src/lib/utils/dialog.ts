import { browser } from "$app/environment";

let syncFrame = 0;

export function showModalDialog(dialog: HTMLDialogElement): void {
  if (!dialog.open) dialog.showModal();
  document.body.classList.add("dialog-open");
}

export function syncDialogBodyLock(): void {
  if (!browser || syncFrame) return;

  syncFrame = requestAnimationFrame(() => {
    syncFrame = 0;
    document.body.classList.toggle(
      "dialog-open",
      Boolean(document.querySelector("dialog[open]"))
    );
  });
}
