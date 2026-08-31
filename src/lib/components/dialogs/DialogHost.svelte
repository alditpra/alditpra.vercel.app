<script lang="ts">
  import Toast from "$lib/components/dialogs/Toast.svelte";
  import { getAppState } from "$lib/state/context";

  const app = getAppState();
  const context = $derived(
    app.activeEntity?.type === "context"
      ? app.data.contexts.find((item) => item.id === app.activeEntity?.id) ?? null
      : null
  );
  const prompt = $derived(
    app.activeEntity?.type === "prompt"
      ? app.data.prompts.find((item) => item.id === app.activeEntity?.id) ?? null
      : null
  );

  const loadContextDialog = () => import("$lib/components/dialogs/ContextDialog.svelte");
  const loadPromptDialog = () => import("$lib/components/dialogs/PromptDialog.svelte");
  const loadSearchDialog = () => import("$lib/components/dialogs/SearchDialog.svelte");
  const loadClearDialog = () => import("$lib/components/dialogs/ClearLocalDialog.svelte");
</script>

{#if context}
  {#key context.id}
    {#await loadContextDialog() then module}
      <module.default item={context} onClose={() => app.closeEntity()} />
    {/await}
  {/key}
{:else if prompt}
  {#key prompt.id}
    {#await loadPromptDialog() then module}
      <module.default {prompt} onClose={() => app.closeEntity()} />
    {/await}
  {/key}
{/if}

{#if app.searchOpen}
  {#await loadSearchDialog() then module}
    <module.default />
  {/await}
{/if}

{#if app.clearDialogOpen}
  {#await loadClearDialog() then module}
    <module.default />
  {/await}
{/if}

<Toast />
