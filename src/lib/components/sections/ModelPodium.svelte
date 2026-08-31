<script lang="ts">
  import ProviderIcon from "$lib/components/ui/ProviderIcon.svelte";
  import { modelTooltip } from "$lib/actions/model-tooltip";
  import type { ModelPodium as ModelPodiumData } from "$lib/types/content";

  let { podium }: { podium: ModelPodiumData } = $props();
  const winners = $derived(podium.models
    .filter((model) => model.placement === "podium")
    .sort((left, right) => (left.rank ?? 99) - (right.rank ?? 99)));
  const audience = $derived(podium.models.filter((model) => model.placement === "field"));
</script>

<section class="section shell model-podium" id="model-podium" data-model-podium use:modelTooltip>
  <div class="section-head model-podium-heading">
    <div>
      <p class="section-kicker">{podium.kicker}</p>
      <h2 class="section-title">{podium.title}</h2>
    </div>
    <p class="section-note">{podium.instruction}</p>
  </div>

  <div class="model-podium-overview">
    <p>{podium.intro}</p>
    <span>Kurasi pribadi · Diperbarui {podium.updated}</span>
  </div>

  <div class="model-awards-stage">
    <ol class="model-awards-podium" aria-label="Tiga model AI pilihan utama">
      {#each winners as model (model.id)}
        <li
          class={`model-awards-winner model-awards-winner--${model.rank}`}
          style={`--model-color:${model.accent};--rank:${model.rank}`}
        >
          <button
            class="model-awards-trigger"
            type="button"
            popovertarget={`model-tooltip-${model.id}`}
            data-model-tooltip-trigger
            data-model-id={model.id}
            aria-controls={`model-tooltip-${model.id}`}
            aria-describedby={`model-tooltip-${model.id}`}
            aria-label={`Peringkat ${model.rank}, ${model.name} dari ${model.provider}. Buka keterangan singkat`}
          >
            <span class="model-awards-icon" aria-hidden="true">
              <ProviderIcon icon={model.icon} />
            </span>
            <span class="model-awards-name">{model.name}</span>
          </button>
          <div class="model-awards-plinth" data-podium-rank={model.rank} aria-hidden="true">
            <strong>0{model.rank}</strong>
            <small>{model.name}</small>
          </div>
          <div class="model-awards-tooltip" id={`model-tooltip-${model.id}`} role="tooltip" popover>
            {model.summary}
          </div>
        </li>
      {/each}
    </ol>

    <div class="model-awards-audience">
      <div class="model-audience-echoes" aria-hidden="true">
        {#each Array(24) as _}<i></i>{/each}
      </div>
      <ul class="model-audience-list" aria-label="Model lain dalam rotasi">
        {#each audience as model (model.id)}
          <li data-audience-model style={`--model-color:${model.accent}`}>
            <button
              class="model-awards-trigger model-audience-seat"
              type="button"
              popovertarget={`model-tooltip-${model.id}`}
              data-model-tooltip-trigger
              data-model-id={model.id}
              aria-controls={`model-tooltip-${model.id}`}
              aria-describedby={`model-tooltip-${model.id}`}
              aria-label={`${model.name} dari ${model.provider}. Buka keterangan singkat`}
            >
              <span class="model-awards-icon" aria-hidden="true">
                <ProviderIcon icon={model.icon} />
              </span>
              <span>{model.name}</span>
            </button>
            <div class="model-awards-tooltip" id={`model-tooltip-${model.id}`} role="tooltip" popover>
              {model.summary}
            </div>
          </li>
        {/each}
      </ul>
    </div>
  </div>
</section>
