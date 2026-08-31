<script lang="ts">
  import { base } from "$app/paths";

  let { name }: { name: string } = $props();
</script>

<div class="profile-orbit__portrait">
  <img src={`${base}/profile-cat.png`} alt={`Avatar ${name}`} width="208" height="208" />
</div>
