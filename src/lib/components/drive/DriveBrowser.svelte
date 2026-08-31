<script lang="ts">
  import { base } from "$app/paths";
  import Icon from "$lib/components/ui/Icon.svelte";
  import DriveItemCard from "$lib/components/drive/DriveItemCard.svelte";
  import type { DriveData } from "$lib/types/content";
  import {
    driveItemMeta,
    filterDriveItems,
    getDriveBreadcrumbs,
    isDriveFolderPage,
    mergeDriveFolderPage,
  } from "$lib/utils/drive";
  import { safeExternalUrl } from "$lib/utils/urls";
  import { onMount, untrack } from "svelte";

  type LoadState = "loading" | "ready" | "error";

  let { drive: initialDrive }: { drive: DriveData } = $props();
  let drive = $state<DriveData>(untrack(() => initialDrive));
  let currentFolderId = $state(untrack(() => initialDrive.rootId));
  let query = $state("");
  let view = $state<"grid" | "list">("grid");
  let loadState = $state<LoadState>("loading");
  let loadMessage = $state("");
  let searchInput: HTMLInputElement | undefined = $state();
  let activeRequest: AbortController | undefined;

  const skeletonItems = [0, 1, 2, 3, 4, 5];
  const folderCache = new Map<string, number>();
  const folderCacheDuration = 5 * 60 * 1_000;
  const visibleItems = $derived(
    loadState === "ready"
      ? filterDriveItems(drive.items, currentFolderId, query)
      : [],
  );
  const breadcrumbs = $derived(getDriveBreadcrumbs(drive, currentFolderId));
  const rootUrl = $derived(safeExternalUrl(drive.rootUrl));

  function responseErrorMessage(value: unknown): string | null {
    if (!value || typeof value !== "object" || !("error" in value)) return null;
    const error = value.error;
    if (!error || typeof error !== "object" || !("message" in error))
      return null;
    return typeof error.message === "string" ? error.message : null;
  }

  async function loadFolder(folderId: string, force = false): Promise<void> {
    const rootRequest = folderId === drive.rootId;
    currentFolderId = folderId;
    query = "";
    const cachedAt = folderCache.get(folderId) ?? 0;
    if (!force && Date.now() - cachedAt < folderCacheDuration) {
      loadState = "ready";
      loadMessage = "";
      return;
    }

    activeRequest?.abort();
    const controller = new AbortController();
    activeRequest = controller;
    loadState = "loading";
    loadMessage = "";

    try {
      const params = new URLSearchParams();
      if (!rootRequest) params.set("folderId", folderId);
      const queryString = params.toString();
      const endpoint = `${base}/api/drive${queryString ? `?${queryString}` : ""}`;
      const response = await fetch(endpoint, {
        headers: { accept: "application/json" },
        signal: controller.signal,
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          responseErrorMessage(payload) ?? "Google Drive belum dapat dimuat.",
        );
      }
      if (
        !isDriveFolderPage(payload) ||
        payload.folderId !== (rootRequest ? payload.rootId : folderId)
      ) {
        throw new Error(
          "Respons Google Drive tidak memiliki format yang dikenali.",
        );
      }

      drive = mergeDriveFolderPage(drive, payload);
      currentFolderId = payload.folderId;
      folderCache.set(payload.folderId, Date.now());
      loadState = "ready";
    } catch (error) {
      if (controller.signal.aborted) return;
      loadMessage =
        error instanceof Error
          ? error.message
          : "Google Drive belum dapat dimuat.";
      loadState = "error";
    } finally {
      if (activeRequest === controller) activeRequest = undefined;
    }
  }

  function openFolder(id: string): void {
    void loadFolder(id);
  }

  function handleShortcut(event: KeyboardEvent): void {
    if (loadState !== "ready") return;
    const target = event.target as HTMLElement | null;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable;
    if (event.key === "/" && !isTyping) {
      event.preventDefault();
      searchInput?.focus();
    }
    if (event.key === "Escape" && document.activeElement === searchInput) {
      query = "";
      searchInput?.blur();
    }
  }

  onMount(() => {
    void loadFolder(initialDrive.rootId);
    return () => activeRequest?.abort();
  });
</script>

<svelte:window onkeydown={handleShortcut} />

<section class="section section--page shell drive-page" id="drive">
  <div class="section-head drive-page__head">
    <div>
      <p class="section-kicker">Pustaka / Google Drive</p>
      <h1 class="section-title">Repository Publik</h1>
    </div>
    <p class="section-note">
      Materi, publikasi, template, dan dokumen pilihan dalam satu ruang.
    </p>
  </div>

  <div
    class="drive-browser"
    aria-busy={loadState === "loading" ? "true" : "false"}
  >
    <div class="drive-browser__toolbar">
      <label class="inline-search drive-search">
        <span class="sr-only">Cari di folder ini</span>
        <Icon name="search" />
        <input
          bind:this={searchInput}
          type="search"
          placeholder={loadState === "loading"
            ? "Menyiapkan Drive…"
            : "Cari di folder ini…"}
          autocomplete="off"
          disabled={loadState !== "ready"}
          bind:value={query}
        />
      </label>

      <div class="drive-browser__actions">
        {#if loadState === "ready" && rootUrl}
          <a
            class="drive-root-link"
            href={rootUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Buka folder utama di Google Drive (tab baru)"
          >
            <Icon name="drive" /><span>Buka Drive</span>
          </a>
        {/if}
        <div
          class="drive-view-toggle"
          role="group"
          aria-label="Pilihan tampilan"
        >
          <button
            type="button"
            aria-label="Tampilan grid"
            aria-pressed={view === "grid"}
            disabled={loadState !== "ready"}
            onclick={() => (view = "grid")}><Icon name="grid" /></button
          >
          <button
            type="button"
            aria-label="Tampilan daftar"
            aria-pressed={view === "list"}
            disabled={loadState !== "ready"}
            onclick={() => (view = "list")}><Icon name="list" /></button
          >
        </div>
      </div>
    </div>

    <div class="drive-browser__pathbar">
      <nav class="drive-breadcrumbs" aria-label="Lokasi folder">
        {#each breadcrumbs as crumb, index (crumb.id)}
          {#if index > 0}<span aria-hidden="true">/</span>{/if}
          <button
            type="button"
            aria-current={index === breadcrumbs.length - 1
              ? "location"
              : undefined}
            disabled={loadState === "loading"}
            onclick={() => openFolder(crumb.id)}>{crumb.name}</button
          >
        {/each}
      </nav>
      <span class="drive-result-count" aria-live="polite">
        {loadState === "loading"
          ? "Memuat…"
          : loadState === "error"
            ? "Tidak tersedia"
            : `${visibleItems.length} item`}
      </span>
    </div>

    <div
      class={`drive-browser__items drive-browser__items--${view}`}
      id="driveGrid"
    >
      {#if loadState === "loading"}
        <span class="sr-only" role="status">Memuat isi Google Drive…</span>
        {#each skeletonItems as item (item)}
          <div class="drive-skeleton" data-drive-skeleton aria-hidden="true">
            <span class="drive-skeleton__icon"></span>
            <span class="drive-skeleton__copy">
              <span class="drive-skeleton__line drive-skeleton__line--title"
              ></span>
              <span class="drive-skeleton__line drive-skeleton__line--meta"
              ></span>
            </span>
            <span class="drive-skeleton__action"></span>
          </div>
        {/each}
      {:else if loadState === "error"}
        <div class="empty-state drive-empty drive-load-error" role="alert">
          <strong>Drive belum bisa dimuat.</strong>
          <span>{loadMessage}</span>
          <button
            class="button button--small button--primary"
            type="button"
            onclick={() => loadFolder(currentFolderId, true)}>Coba lagi</button
          >
        </div>
      {:else}
        {#each visibleItems as item (item.id)}
          <DriveItemCard
            {item}
            meta={driveItemMeta(item)}
            onOpenFolder={openFolder}
          />
        {:else}
          <div class="empty-state drive-empty">
            <strong
              >{query
                ? "File tidak ditemukan."
                : "Folder ini masih kosong."}</strong
            >
            {query
              ? "Coba kata kunci lain di folder ini."
              : "Belum ada file yang dapat ditampilkan."}
          </div>
        {/each}
      {/if}
    </div>
  </div>

  <p class="drive-page__hint">
    Daftar diperbarui otomatis dari Google Drive dan disimpan sementara selama
    lima menit.
  </p>

  <noscript>
    <div
      class="noscript-catalog drive-noscript"
      aria-label="Status Google Drive"
    >
      <p>
        Aktifkan JavaScript untuk memuat dan menelusuri Google Drive melalui
        koneksi aman.
      </p>
    </div>
  </noscript>
</section>
