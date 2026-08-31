<script lang="ts">
  import Icon from "$lib/components/ui/Icon.svelte";
  import type { DriveItem } from "$lib/types/content";
  import { driveBadgeLabel, driveTypeClass } from "$lib/utils/drive";
  import { safeExternalUrl } from "$lib/utils/urls";

  interface Props {
    item: DriveItem;
    meta: string;
    onOpenFolder: (id: string) => void;
  }

  let { item, meta, onOpenFolder }: Props = $props();
  const url = $derived(safeExternalUrl(item.url));
  const typeClass = $derived(driveTypeClass(item));
  const badgeLabel = $derived(driveBadgeLabel(item));
</script>

{#snippet content()}
  <span class:drive-item__icon--folder={item.kind === "folder"} class={`drive-item__icon drive-item__icon--${typeClass}`}>
    {#if item.kind === "folder"}
      <Icon name="folder" />
    {:else}
      <Icon name="file" />
      <span>{badgeLabel}</span>
    {/if}
  </span>
  <span class="drive-item__copy">
    <strong>{item.name}</strong>
    <span>{meta}</span>
  </span>
  <span class="drive-item__action"><Icon name={item.kind === "folder" ? "arrow" : "external"} /></span>
{/snippet}

{#if item.kind === "folder"}
  <button
    class="drive-item"
    type="button"
    data-drive-folder={item.id}
    aria-label={`Buka folder ${item.name}`}
    onclick={() => onOpenFolder(item.id)}
  >{@render content()}</button>
{:else if url}
  <a
    class="drive-item"
    data-drive-file={item.id}
    href={url}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={`Buka ${item.name} di Google Drive`}
  >{@render content()}</a>
{:else}
  <div class="drive-item drive-item--unavailable" data-drive-file={item.id} aria-disabled="true" title="Tautan file belum dikonfigurasi">
    {@render content()}
  </div>
{/if}
