<script lang="ts">
  import Icon from "$lib/components/ui/Icon.svelte";
  import { getAppState } from "$lib/state/context";
  import type { ContextItem } from "$lib/types/content";
  import { copyText } from "$lib/utils/clipboard";
  import { countWords } from "$lib/utils/prompt";

  let { item }: { item: ContextItem } = $props();
  const app = getAppState();

  async function copyContext(): Promise<void> {
    const copied = await copyText(item.context);
    app.showToast(copied ? "Konteks berhasil disalin" : "Konteks belum dapat disalin");
  }
</script>

<article class="context-card">
  <div class="context-card__rail">
    <span><i class="status-dot status-dot--context"></i>{item.type} · {item.category}</span>
    <span>{countWords(item.context)} kata</span>
  </div>
  <div class="context-card__body">
    <h3>{item.title}</h3>
    <p class="context-card__summary">{item.summary}</p>
    <pre class="context-snippet" lang={item.lang}>{item.context.slice(0, 220)}</pre>
    <div class="context-card__actions">
      <button
        class="button button--small button--primary"
        type="button"
        data-open-context={item.id}
        aria-label={`Buka ${item.title}`}
        onclick={() => app.openEntity("context", item.id)}
      >Buka <Icon name="arrow" /></button>
      <button
        class="favorite"
        type="button"
        data-favorite-type="context"
        data-favorite-id={item.id}
        aria-label={`${app.isFavorite("context", item.id) ? "Hapus dari" : "Tambahkan ke"} favorit`}
        aria-pressed={app.isFavorite("context", item.id)}
        onclick={() => app.toggleFavorite("context", item.id)}
      ><Icon name="heart" /></button>
      <button class="icon-btn" type="button" data-copy-context={item.id} aria-label={`Salin ${item.title}`} onclick={copyContext}>
        <Icon name="copy" />
      </button>
    </div>
  </div>
</article>
