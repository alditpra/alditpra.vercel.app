<script lang="ts">
  import { getAppState } from "$lib/state/context";

  const app = getAppState();
  let toastElement: HTMLDivElement | undefined = $state();

  $effect(() => {
    const message = app.toast;
    const element = toastElement;
    if (!element || typeof element.showPopover !== "function") return;

    const isOpen = element.matches(":popover-open");
    if (message) {
      if (!isOpen) element.showPopover();
      return;
    }

    if (!isOpen) return;
    const hideTimer = window.setTimeout(() => {
      if (!app.toast && element.matches(":popover-open")) element.hidePopover();
    }, 250);
    return () => window.clearTimeout(hideTimer);
  });
</script>

<div
  bind:this={toastElement}
  class="toast"
  class:is-visible={Boolean(app.toast)}
  id="toast"
  popover="manual"
  role="status"
  aria-live="polite"
  aria-atomic="true"
>
  <span class="toast__dot"></span>
  <span id="toastText">{app.toast}</span>
</div>
