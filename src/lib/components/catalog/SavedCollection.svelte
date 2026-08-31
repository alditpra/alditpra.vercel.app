<script lang="ts">
  import Icon from "$lib/components/ui/Icon.svelte";
  import { getAppState } from "$lib/state/context";
  import type { EntityType } from "$lib/types/content";
  import { getEntity } from "$lib/utils/catalog";

  const app = getAppState();
  const labels: Record<EntityType, string> = {
    context: "Konteks AI",
    prompt: "Prompt"
  };
  const icons = {
    context: "context",
    prompt: "prompt"
  } as const;

  const saved = $derived.by(() => app.favorites.flatMap((key) => {
    const [type, id] = key.split(":") as [EntityType, string];
    const item = getEntity(app.data, type, id);
    return item ? [{ type, item }] : [];
  }));
</script>

<section class="section shell section--saved" id="favorit">
  <div class="section-head">
    <div>
      <p class="section-kicker">04 / Koleksi lokal</p>
      <h2 class="section-title">Favorit</h2>
    </div>
    <button
      class="button button--small button--ghost"
      type="button"
      id="clearLocal"
      disabled={saved.length === 0}
      aria-label={saved.length ? `Hapus ${saved.length} item favorit` : "Belum ada favorit untuk dihapus"}
      onclick={() => app.clearDialogOpen = true}
    >Bersihkan</button>
  </div>
  <p class="section-privacy">Favorit hanya disimpan di browser perangkat ini. Tidak ada input prompt yang dikirim ke server.</p>
  <div class="saved-preview" id="savedPreview">
    {#each saved as entity (`${entity.type}:${entity.item.id}`)}
      <button
        class="saved-item"
        type="button"
        data-open-context={entity.type === "context" ? entity.item.id : undefined}
        data-open-prompt={entity.type === "prompt" ? entity.item.id : undefined}
        onclick={() => app.openEntity(entity.type, entity.item.id)}
      >
        <span class="saved-item__identity">
          <span class="saved-item__icon"><Icon name={icons[entity.type]} /></span>
          <span class="saved-item__text">
            <strong>{entity.item.title}</strong>
            <span>{labels[entity.type]} · Favorit</span>
          </span>
        </span>
        <span class="arrow-circle"><Icon name="arrow" /></span>
      </button>
    {:else}
      <div class="empty-state">
        <strong>Belum ada favorit.</strong>
        Tambahkan konteks AI atau prompt agar mudah ditemukan kembali.
      </div>
    {/each}
  </div>
</section>
