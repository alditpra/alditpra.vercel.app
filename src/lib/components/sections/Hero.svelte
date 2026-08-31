<script lang="ts">
  import { base } from "$app/paths";
  import Icon from "$lib/components/ui/Icon.svelte";
  import Portrait from "$lib/components/ui/Portrait.svelte";
  import type { Profile } from "$lib/types/content";
  import type { IconName } from "$lib/ui/icons";

  let { profile }: { profile: Profile } = $props();
  const enabledContacts = $derived(profile.contacts.filter((contact) => contact.enabled));
  const emailContact = $derived(enabledContacts.find((contact) => contact.id === "email"));
  const secondaryContacts = $derived(enabledContacts.filter((contact) => contact.id !== "email"));
  const expertiseSummary = $derived(profile.expertise
    .map((item) => [item.accessibleLabel, item.accessibleDetail].filter(Boolean).join(" "))
    .join(", "));

  function iconName(value: string): IconName {
    return value as IconName;
  }
</script>

<section class="hero shell" id="beranda">
  <div class="hero__copy">
    <p class="eyebrow" lang="en">{profile.role}</p>
    <h1>
      {profile.hero.title}
      <span class="accent">{profile.hero.accent}</span>
    </h1>
    <p class="hero__lede">{profile.hero.lead}</p>
    <div class="hero__actions">
      <a class="button button--primary" href={`${base}/drive/`}>
        Buka Google Drive
        <Icon name="arrow" />
      </a>
      {#if emailContact}
        <a class="button button--ghost" href={emailContact.url}>
          <Icon name="mail" />
          Hubungi saya
        </a>
      {/if}
    </div>

    {#if secondaryContacts.length}
      <nav class="contact-strip" aria-label="Kontak lainnya">
        {#each secondaryContacts as contact (contact.id)}
          <a
            href={contact.url}
            target={contact.external ? "_blank" : undefined}
            rel={contact.external ? "noopener noreferrer" : undefined}
          >
            <Icon name={iconName(contact.icon)} />
            {contact.label}
            {#if contact.external}<span class="sr-only">(dibuka di tab baru)</span>{/if}
          </a>
        {/each}
      </nav>
    {/if}
  </div>

  <div class="hero__visual" role="group" aria-label="Avatar dan area keahlian solusi digital">
    <p class="sr-only">Area keahlian: {expertiseSummary}.</p>
    <div class="profile-orbit">
      <span class="profile-orbit__glow" aria-hidden="true"></span>
      <span class="profile-orbit__ring profile-orbit__ring--outer" aria-hidden="true"></span>
      <span class="profile-orbit__ring profile-orbit__ring--middle" aria-hidden="true"></span>
      <span class="profile-orbit__ring profile-orbit__ring--inner" aria-hidden="true"></span>
      <span class="profile-orbit__indicator" aria-hidden="true">
        <span class="profile-orbit__indicator-dot"></span>
      </span>
      <span class="profile-orbit__particle profile-orbit__particle--lower-right" aria-hidden="true"></span>

      {#each profile.expertise as skill, index (skill.label)}
        <span
          class={`profile-orbit__skill profile-orbit__skill--${index + 1}`}
          lang={skill.lang}
          aria-hidden="true"
        >
          {skill.label}
          {#if skill.detail}<small>{skill.detail}</small>{/if}
        </span>
      {/each}

      <Portrait name={profile.name} />
    </div>
  </div>
</section>
