import { browser } from "$app/environment";
import { onNavigate } from "$app/navigation";

export function initializePageTransitions(): void {
  onNavigate((navigation) => {
    if (!browser || !navigation.to?.url) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (typeof document.startViewTransition === "function") {
      return new Promise<void>((navigationMayProceed) => {
        document.startViewTransition(async () => {
          navigationMayProceed();
          await navigation.complete;
        });
      });
    }

    document.body.classList.add("is-page-leaving");
    document.body.setAttribute("aria-busy", "true");
    return new Promise<() => void>((resolve) => {
      window.setTimeout(() => {
        resolve(() => {
          document.body.classList.remove("is-page-leaving");
          document.body.removeAttribute("aria-busy");
        });
      }, 120);
    });
  });
}
