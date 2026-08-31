<script lang="ts">
  import { onMount } from "svelte";
  import Icon from "$lib/components/ui/Icon.svelte";
  import { getAppState } from "$lib/state/context";
  import type { PromptItem } from "$lib/types/content";
  import { copyText } from "$lib/utils/clipboard";
  import { showModalDialog, syncDialogBodyLock } from "$lib/utils/dialog";
  import {
    buildPrompt,
    extractVariables,
    isLongVariable,
    variableLabel
  } from "$lib/utils/prompt";

  interface Props {
    prompt: PromptItem;
    onClose: () => void;
  }

  let { prompt, onClose }: Props = $props();
  const app = getAppState();
  let dialog: HTMLDialogElement;
  let values = $state<Record<string, string>>({});
  let closeNotified = false;
  let returnFocus: HTMLElement | null = null;

  const variables = $derived(extractVariables(prompt.prompt));
  const preview = $derived(buildPrompt(prompt.prompt, values));
  const filledCount = $derived(
    variables.filter((variable) => values[variable]?.trim()).length
  );

  onMount(() => {
    returnFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    showModalDialog(dialog);
    dialog
      .querySelector<HTMLElement>("[data-prompt-variable], [data-close-dialog]")
      ?.focus();

    return () => {
      syncDialogBodyLock();
      if (returnFocus?.isConnected) returnFocus.focus();
    };
  });

  function notifyClose(): void {
    syncDialogBodyLock();
    if (closeNotified) return;
    closeNotified = true;
    onClose();
  }

  function requestClose(): void {
    if (dialog.open) {
      dialog.close();
      return;
    }
    notifyClose();
  }

  function handleCancel(event: Event): void {
    event.preventDefault();
    requestClose();
  }

  function handleBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) requestClose();
  }

  function updateValue(variable: string, value: string): void {
    values[variable] = value;
  }

  function resetBuilder(): void {
    values = {};
    app.showToast("Variabel dikosongkan");
  }

  async function copyFinalPrompt(): Promise<void> {
    const copied = await copyText(preview);
    app.showToast(copied ? "Prompt berhasil disalin" : "Prompt belum dapat disalin");
  }
</script>

<dialog
  id="promptDialog"
  bind:this={dialog}
  data-prompt-id={prompt.id}
  aria-labelledby="promptDialogTitle"
  aria-describedby="promptDialogDescription"
  oncancel={handleCancel}
  onclose={notifyClose}
  onclick={handleBackdrop}
>
  <div class="dialog-shell">
    <div class="dialog-head">
      <div class="dialog-head__meta">
        <span>Prompt</span>
        <strong id="promptDialogMeta">{prompt.category} / {variables.length} variabel</strong>
      </div>
      <button
        class="icon-btn"
        type="button"
        data-close-dialog
        aria-label="Tutup detail prompt"
        onclick={requestClose}
      >
        <Icon name="close" />
      </button>
    </div>

    <div class="dialog-body" id="promptDialogBody">
      <p class="eyebrow">{prompt.category} · Prompt</p>
      <h2 class="dialog-title" id="promptDialogTitle">{prompt.title}</h2>
      <p class="dialog-lede" id="promptDialogDescription">{prompt.summary}</p>
      <div class="tags">
        {#each prompt.tags as tag (tag)}
          <span class="tag">{tag}</span>
        {/each}
      </div>

      <div class="prompt-workspace">
        <section class="prompt-builder-form" aria-labelledby="promptBuilderInputsLabel">
          <div class="panel-label">
            <span id="promptBuilderInputsLabel">Input variabel</span>
            <span>Hanya di perangkat</span>
          </div>
          <div class="builder-fields">
            {#each variables as variable (variable)}
              <div class="field">
                <label for={`var-${variable}`}>{variableLabel(variable)}</label>
                {#if isLongVariable(variable)}
                  <textarea
                    id={`var-${variable}`}
                    rows="3"
                    data-prompt-variable={variable}
                    placeholder={`Isi ${variableLabel(variable).toLocaleLowerCase("id-ID")}…`}
                    value={values[variable] ?? ""}
                    oninput={(event) => updateValue(variable, event.currentTarget.value)}
                  ></textarea>
                {:else}
                  <input
                    id={`var-${variable}`}
                    data-prompt-variable={variable}
                    placeholder={`Isi ${variableLabel(variable).toLocaleLowerCase("id-ID")}…`}
                    value={values[variable] ?? ""}
                    oninput={(event) => updateValue(variable, event.currentTarget.value)}
                  />
                {/if}
              </div>
            {/each}
          </div>
        </section>

        <section class="prompt-builder-preview" aria-labelledby="promptBuilderPreviewLabel">
          <div class="panel-label">
            <span id="promptBuilderPreviewLabel">Pratinjau langsung</span>
            <span id="filledVariableCount" aria-live="polite">
              {filledCount}/{variables.length} terisi
            </span>
          </div>
          <pre class="prompt-code" id="finalPromptPreview">{preview}</pre>
        </section>
      </div>

      <div class="dialog-actions">
        <button
          class="button button--primary"
          type="button"
          data-copy-final={prompt.id}
          onclick={copyFinalPrompt}
        >
          <Icon name="copy" /> Salin prompt final
        </button>
        <button
          class="button button--ghost"
          type="button"
          data-reset-builder
          onclick={resetBuilder}
        >
          Reset variabel
        </button>
        <button
          class="button button--ghost"
          type="button"
          data-favorite-type="prompt"
          data-favorite-id={prompt.id}
          aria-label={`${app.isFavorite("prompt", prompt.id) ? "Hapus dari" : "Tambahkan ke"} favorit`}
          aria-pressed={app.isFavorite("prompt", prompt.id)}
          onclick={() => app.toggleFavorite("prompt", prompt.id)}
        >
          <Icon name="heart" />
          {app.isFavorite("prompt", prompt.id) ? "Favorit" : "Favoritkan"}
        </button>
      </div>
    </div>
  </div>
</dialog>
