<script lang="ts">
  import { base } from "$app/paths";
  import { getAppState } from "$lib/state/context";

  const profile = getAppState().data.profile;
  const year = new Date().getFullYear();
</script>

<footer class="footer shell">
  <div class="footer__inner">
    <div>
      <a class="brand" href={`${base}/`}>
        <span class="brand__mark" aria-hidden="true">
          <span class="brand__initial">A</span>
        </span>
        <span>{profile.name}</span>
      </a>
      <p class="footer__description">{profile.footerDescription}</p>
    </div>
    <div class="footer__meta">© {year} {profile.name}</div>
  </div>
</footer>
