<script lang="ts">
  import Icon from "$lib/components/ui/Icon.svelte";
  import { getAppState } from "$lib/state/context";
  import type { PromptItem } from "$lib/types/content";
  import { copyText } from "$lib/utils/clipboard";
  import { extractVariables } from "$lib/utils/prompt";

  let { prompt }: { prompt: PromptItem } = $props();
  const app = getAppState();

  async function copyPrompt(): Promise<void> {
    const copied = await copyText(prompt.prompt);
    app.showToast(copied ? "Prompt berhasil disalin" : "Prompt belum dapat disalin");
  }
</script>

<article class="prompt-card">
  <div class="prompt-card__rail">
    <span><i class="status-dot"></i>{prompt.category}</span>
    <span>{extractVariables(prompt.prompt).length} var</span>
  </div>
  <div class="prompt-card__body">
    <h3>{prompt.title}</h3>
    <p class="prompt-card__summary">{prompt.summary}</p>
    <pre class="prompt-snippet">{prompt.prompt.slice(0, 200)}</pre>
    <div class="prompt-card__actions">
      <button
        class="button button--small button--primary"
        type="button"
        data-open-prompt={prompt.id}
        aria-label={`Buka builder ${prompt.title}`}
        onclick={() => app.openEntity("prompt", prompt.id)}
      >Buka <Icon name="arrow" /></button>
      <button
        class="favorite"
        type="button"
        data-favorite-type="prompt"
        data-favorite-id={prompt.id}
        aria-label={`${app.isFavorite("prompt", prompt.id) ? "Hapus dari" : "Tambahkan ke"} favorit`}
        aria-pressed={app.isFavorite("prompt", prompt.id)}
        onclick={() => app.toggleFavorite("prompt", prompt.id)}
      ><Icon name="heart" /></button>
      <button class="icon-btn" type="button" data-copy-prompt={prompt.id} aria-label={`Salin ${prompt.title}`} onclick={copyPrompt}>
        <Icon name="copy" />
      </button>
    </div>
  </div>
</article>
