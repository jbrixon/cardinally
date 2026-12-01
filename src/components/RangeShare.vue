<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { coordinateLabel, formatCardMetric, rangeExtremes } from '../lib/range-card.js'
import { createCardImage, resolveExtremeName } from '../lib/range-card-browser.js'

const props = defineProps({
  points: { type: Array, required: true },
  travelBox: { type: Object, required: true },
  placeNames: { type: Object, required: true }
})
const emit = defineEmits(['close'])
const dialog = ref(null)
const imageUrl = ref('')
const error = ref('')
const coordinateFallback = ref(false)
const description = ref('')
let disposed = false

async function generate() {
  error.value = ''
  coordinateFallback.value = false
  try {
    const extremes = rangeExtremes(props.points, props.travelBox)
    const names = new Map()
    // Resolve each distinct extreme once, sequentially to keep requests modest.
    for (const { point } of extremes) {
      const key = point.join(',')
      if (names.has(key)) continue
      let name = props.placeNames[key]
      if (!name) {
        try {
          name = await resolveExtremeName(point)
        } catch {
          /* Coordinates remain useful offline. */
        }
      }
      if (disposed) return
      if (!name) coordinateFallback.value = true
      names.set(key, name || coordinateLabel(point))
    }
    const namedExtremes = extremes.map((extreme) => ({
      ...extreme,
      name: names.get(extreme.point.join(','))
    }))
    const box = props.travelBox
    const measurements = `${formatCardMetric(box.areaKm2)} square kilometres. ${formatCardMetric(box.northSouthKm)} kilometres north–south. ${formatCardMetric(box.eastWestKm)} kilometres east–west. `
    description.value =
      measurements + namedExtremes.map(({ title, name }) => `${title}: ${name}`).join('. ')
    const url = await createCardImage({ box: props.travelBox, extremes: namedExtremes })
    if (disposed) URL.revokeObjectURL(url)
    else imageUrl.value = url
  } catch (reason) {
    if (!disposed)
      error.value = reason.message || 'The image could not be created. Please try again.'
  }
}

onMounted(() => {
  dialog.value.showModal()
  generate()
})
onBeforeUnmount(() => {
  disposed = true
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
})
</script>

<template>
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="range-share"
      aria-labelledby="share-heading"
      @close="emit('close')"
      @click="$event.target === dialog && dialog.close()"
    >
      <header class="share-header">
        <h2 id="share-heading">Share your range</h2>
        <button type="button" aria-label="Close sharing preview" autofocus @click="dialog.close()">
          Close
        </button>
      </header>
      <div class="share-preview" :aria-busy="!imageUrl && !error">
        <img
          v-if="imageUrl"
          :src="imageUrl"
          :alt="`My cardinal range. ${description}`"
          width="1080"
          height="1350"
        />
        <p v-else-if="error" role="alert">
          {{ error }} <button type="button" @click="generate">Try again</button>
        </p>
        <p v-else role="status">Creating your travel infographic…</p>
      </div>
      <p v-if="coordinateFallback && imageUrl" class="share-note">
        Some place names are unavailable; coordinates are shown instead.
      </p>
      <footer>
        <a
          v-if="imageUrl"
          class="download-button"
          :href="imageUrl"
          download="cardinally-my-range.png"
          >Download image</a
        >
        <button v-else type="button" disabled>Download image</button>
        <span class="share-note">PNG · 1080 × 1350</span>
      </footer>
    </dialog>
  </Teleport>
</template>

<style scoped>
.range-share {
  position: fixed;
  inset: 0;
  width: min(100% - 24px, 560px);
  max-height: calc(100dvh - 24px);
  margin: auto;
  padding: 20px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 0;
  border-radius: 12px;
  background: var(--paper);
  color: var(--ink);
  box-shadow: 0 16px 64px rgb(22 32 36 / 25%);
}
.range-share::backdrop {
  background: rgb(22 32 36 / 65%);
}
.share-header,
footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.share-header {
  margin-bottom: 16px;
}
h2 {
  font:
    400 26px Georgia,
    serif;
}
button,
.download-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 5px;
  background: transparent;
  color: var(--green);
  font:
    600 14px 'Avenir Next',
    Avenir,
    'Segoe UI',
    sans-serif;
  cursor: pointer;
  text-decoration: none;
}
button:hover:not(:disabled) {
  background: #eaeadd;
}
button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
button:focus-visible,
a:focus-visible {
  outline: 2px solid var(--green);
  outline-offset: 3px;
}
.share-preview {
  display: grid;
  place-items: center;
  min-height: 260px;
  background: #e6e9dc;
}
.share-preview img {
  display: block;
  width: 100%;
  height: auto;
}
.share-preview p {
  padding: 24px;
  color: var(--green);
}
.share-preview button {
  margin-top: 12px;
}
footer {
  margin-top: 16px;
}
.download-button {
  background: var(--red);
  color: var(--paper);
  border-color: var(--red);
}
.download-button:hover {
  background: #961b15;
}
.share-note {
  color: var(--muted);
  font-size: 12px;
}
p.share-note {
  margin-top: 12px;
}
@media (max-width: 640px) {
  .range-share {
    padding: 16px;
  }
  h2 {
    font-size: 23px;
  }
}
</style>
