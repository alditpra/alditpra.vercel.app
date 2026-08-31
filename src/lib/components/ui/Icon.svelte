<script lang="ts">
  import { FALLBACK_ICON, icons, type IconName } from "$lib/ui/icons";

  interface Props {
    name: IconName;
  }

  let { name }: Props = $props();
</script>

{@html icons[name] ?? FALLBACK_ICON}
