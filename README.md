# **Inview**

![Inview](https://github.com/macrulezru/assets/blob/master/packages-images/inview-vuecraft.png?raw=true)

Framework-agnostic engines for scroll tracking, element visibility, and
viewport-relative position — with adapters for Vue 3, Nuxt, and React
sharing one `requestAnimationFrame` loop and a pooled
`IntersectionObserver`. Pick the package for your framework; the
underlying engines and the options/behavior they expose stay the same
either way.

---

## Packages

| Package | Description |
| --- | --- |
| [`@macrulez/inview-core`](packages/core) | Framework-agnostic engine — no Vue, no React, just `subscribe`/`unsubscribe` functions any adapter can wrap. |
| [`@macrulez/inview-vue`](packages/vue) | Vue 3 composables (`useScroll`, `useElementVisibility`, `useElementViewport`, `useElementsViewport`, `useParallaxLayer`), a `v-reveal` directive, and an `<InView>` renderless component — plus every core export, re-exported. |
| [`@macrulez/inview-nuxt`](packages/nuxt) | Nuxt module wrapping the Vue package — auto-imports (composables **and** the core engines), `v-reveal` registered globally, SSR-safe defaults from `nuxt.config.ts`. |
| [`@macrulez/inview-react`](packages/react) | React hooks on `useSyncExternalStore`, mirroring the Vue adapter's API 1:1 — including an `<InView>` render-prop component, an `<InviewProvider>` for app-level defaults, and a `useReveal` hook for `v-reveal`-style class/attribute toggling. |

---

## Features

- **Scroll tracking** — position, direction, progress, and velocity for the window or an element, all derived on one shared `requestAnimationFrame` loop instead of a separate loop per subscriber
- **Visibility tracking** — reactive `IntersectionObserver`-backed visibility with enter/leave edge detection and a `once` mode; observers are pooled by `(root, rootMargin, threshold)` (compared **by value**, so an inline array literal still reuses the pool), so many elements with the same options share one native observer. `once`/`onEnter`/`onLeave` update live when they change (a ref in Vue, a new value on re-render in React) without losing the pooled subscription; `threshold`/`rootMargin`/`root` changing is a real re-subscribe either way, since pool membership is keyed on them
- **A reveal controller for markup you don't control element-by-element** — `createRevealController()` scans the DOM for a selector (a class, a `data-*` attribute, or both), toggles a class/attribute on each match as it enters the viewport, and picks up elements added later (an async-rendered list) automatically via `MutationObserver` — no per-element composable/hook call needed. Built-in stagger delay (skipped automatically under `prefers-reduced-motion`), per-element overrides via `data-reveal-*` attributes.
- **`v-reveal` directive and `<InView>` component (Vue), `<InView>` and `<InviewProvider>` (React)** — the same reveal behavior at the single-element level, for when a `v-for`/mapped item needs its own `onEnter`/reactive `isVisible` instead of one page-wide controller.
- **Element viewport position** — an element's bounding rect, how far it's traveled through the viewport (`viewportProgress`, 0..1), and its distance from the viewport's center; pass `root` to measure against a scroll container instead of the window, for elements inside `overflow: auto` (dashboards, modals). Vue's `useElementsViewport()` tracks a whole `v-for` map or array of refs in one `setup()` call — one `createElementTracker` per live node, on the same shared rAF loop
- **A parallax layer primitive** — turns `viewportProgress` into a CSS transform with a configurable speed, axis, edge clamping, and easing, and disables itself under `prefers-reduced-motion` automatically
- **A stagger delay utility** — `staggerDelay(index, { step, max, mode })` for grid/list reveal effects, instead of hand-rolling the delay math at every call site; `mode: 'cycle'` wraps back to 0 past `max` for a repeating wave instead of flattening
- **Scroll-to-element and scrollspy** — `scrollToElement()`/`useScrollTo()` for a smooth scroll to an element with a px offset (clearing a sticky header, say), and `createScrollSpy()`/`useScrollSpy()` for nav-highlighting which section is currently active, both built on the same pooled primitives as everything else here
- **SSR-safe everywhere** — every engine and composable/hook returns a static no-op snapshot without a `window`, and starts a real subscription once it's actually running on the client — no `<ClientOnly>` wrapping required
- **Vue, Nuxt, and React adapters over one core** — the same capabilities exist as Vue composables, auto-imported Nuxt composables/directive, and React hooks with the same API and behavior; **every adapter re-exports the full core** (engines, `ObserverPool`, `createRevealController`, utilities), so installing just one adapter package reaches the framework-agnostic layer too — no separate `@macrulez/inview-core` install needed
- **Zero peer dependencies in core** — `@macrulez/inview-core` runs anywhere, including outside a framework entirely

---

## When you'd reach for this

Reveal-on-scroll effects, parallax, a reading-progress indicator — a common enough need that usually gets solved either with a heavy animation library or hand-rolled scroll listeners and `IntersectionObserver`s duplicated in every component. Inview handles that mechanics once, at the shared-engine level.

- **Every component wires up its own scroll listener** — Ten components reacting to scroll means ten `addEventListener("scroll")` calls and ten recalculations per frame. Scroll state instead flows through one shared rAF loop — any number of subscribers, but only one real listener per distinct set of options.
- **A feed of hundreds of cards, each revealing itself at its own moment** — Watching each one with its own `IntersectionObserver` means hundreds of instances on a single page. Cards that share the same tracking options share one observer instead of spawning one each.
- **~100 `.reveal` elements across a page, some rendered by a `v-for` after an async fetch** — A single `useElementVisibility()` call is built for one already-known element in `setup()`, not a list that grows after the fact. `createRevealController()` scans for a selector once, toggles a class as each match enters the viewport, and picks up elements added later on its own — no wrapper component per list item.
- **A parent owns a map of scene-node refs and needs `viewportProgress` for each** — `useElementViewport()` is one element per call, and composables cannot run inside a parent `v-for`. Vue's `useElementsViewport(sceneNodeRefs)` is the batch path: keyed results, trackers added and removed with the list.
- **A Nuxt page renders on the server, where there's no window** — A composable that just throws or returns garbage on the server is a common source of hydration warnings. Every engine and composable is SSR-safe out of the box.
- **The same tracking logic is needed in both a Vue app and a React app** — A design system, or a project mid-migration where some screens are Vue and some are React. The hooks mirror the composables 1:1 because both are built on the same framework-agnostic core underneath.

---

## Installation

| Peer dependency | Required |
| --- | --- |
| Node.js `18+` | always |
| Vue `^3.3.0` | only for `@macrulez/inview-vue` |
| Nuxt `^3.9.0 \|\| ^4.0.0` | only for `@macrulez/inview-nuxt` |
| React `^18.0.0 \|\| ^19.0.0` | only for `@macrulez/inview-react` |

Install whichever adapter matches your project — each one already depends on `@macrulez/inview-core`, so you don't need to install core yourself unless you're using it directly, with no framework:

```bash
npm install @macrulez/inview-core   # framework-agnostic core only
npm install @macrulez/inview-vue    # Vue 3
npm install @macrulez/inview-nuxt   # Nuxt (pulls in the Vue adapter)
npm install @macrulez/inview-react  # React
```

### Quick start — Vanilla / Core

```ts
import { createScrollEngine } from '@macrulez/inview-core'

const scroll = createScrollEngine()

scroll.subscribe((state) => {
  console.log(state.y, state.direction, state.progress)
})
```

### Quick start — Vue

```vue
<script setup>
import { useScroll } from '@macrulez/inview-vue'

const { y, direction, progress } = useScroll()
</script>

<template>
  <div>{{ y }}px, scrolling {{ direction }}, {{ Math.round(progress * 100) }}%</div>
</template>
```

### Quick start — Nuxt

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@macrulez/inview-nuxt'],
  inview: {
    defaultRootMargin: '-10% 0px',
  },
})
```

```vue
<script setup>
// useScroll is auto-imported — no explicit import needed
const { y, isScrolling } = useScroll()
</script>
```

### Quick start — React

```tsx
import { useScroll } from '@macrulez/inview-react'

function ScrollIndicator() {
  const { y, direction, progress } = useScroll()
  return (
    <div>
      {y}px, scrolling {direction}, {Math.round(progress * 100)}%
    </div>
  )
}
```

### More examples

#### Reveal-on-scroll, once

`once: true` stops observing the moment an element has appeared — the common "fade this card in the first time it's seen" case, without re-triggering on every scroll back and forth.

```vue
<script setup>
import { useTemplateRef } from 'vue'
import { useElementVisibility } from '@macrulez/inview-vue'

const card = useTemplateRef('card')
const { isVisible } = useElementVisibility(card, { threshold: 0.3, once: true })
</script>

<template>
  <div ref="card" :class="{ 'is-visible': isVisible }">...</div>
</template>
```

#### Reveal at scale, without per-element wiring

`createRevealController()` scans the DOM once for `selector` (a class, a `data-*` attribute, or both — the default matches either), toggles a class as each match enters the viewport, and keeps watching for elements added later via `MutationObserver` — the whole "~100 `.reveal` elements across dynamically rendered lists" case from a single call, framework-agnostic:

```ts
import { createRevealController } from '@macrulez/inview-core'
// or '@macrulez/inview-vue' / '@macrulez/inview-react' — re-exported from both

const controller = createRevealController({
  selector: '[data-reveal], .reveal', // the default — class or data-attribute, your pick
  stagger: { step: 70, max: 4 }, // writes a --reveal-delay CSS var based on discovery order
})

// controller.destroy() when the page/app tears down
```

```css
.reveal {
  opacity: 0;
  transition: opacity 0.4s ease-out;
  transition-delay: var(--reveal-delay, 0ms);
}
.reveal.in {
  opacity: 1;
}
```

Per-element `data-reveal-*` attributes override the controller's defaults without touching JS — `data-reveal-once="false"`, `data-reveal-threshold="0.5"`, `data-reveal-class="visible"`, `data-reveal-delay="140"`, `data-reveal-group="grid-a"` (stagger counted within a group instead of globally). `once` defaults to `true` here (unlike `useElementVisibility`'s `false`) — a reveal effect almost always wants it.

#### `v-reveal` inside `v-for` (Vue)

For per-item control (a different `onEnter`, or just not wanting one page-wide controller), `v-reveal` works directly inside `v-for` — a directive is DOM-level, not bound to `setup()` the way a composable is:

```vue
<template>
  <div v-for="item in items" :key="item.id" v-reveal.once class="card">
    {{ item.title }}
  </div>
</template>
```

`v-reveal="{ once: true, threshold: 0.3, onEnter: (info) => track(item.id) }"` for per-item options straight off the loop variable.

#### Viewport progress for a `v-for` scene graph (Vue)

`useElementsViewport(sceneNodeRefs)` is the batch path — one call in `setup()`, results keyed like the ref map, trackers created and destroyed as nodes appear and leave. Do not call `useElementViewport` inside the parent loop.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { useElementsViewport } from '@macrulez/inview-vue'

const nodes = [{ id: 'hero' }, { id: 'mid' }, { id: 'footer' }]
const sceneNodeRefs = ref<Record<string, HTMLElement>>({})

function setSceneNodeRef(id: string, el: Element | null) {
  if (el instanceof HTMLElement) sceneNodeRefs.value[id] = el
  else delete sceneNodeRefs.value[id]
}

const viewports = useElementsViewport(sceneNodeRefs)
</script>

<template>
  <section
    v-for="node in nodes"
    :key="node.id"
    :ref="(el) => setSceneNodeRef(node.id, el)"
  >
    {{ viewports[node.id]?.viewportProgress }}
  </section>
</template>
```

#### Two layers, two speeds

`useParallaxLayer` (or `useElementViewport` directly, for full control) turns scroll position into a CSS transform — stack a few at different `speed`s for a classic parallax scene, all driven by the same shared rAF loop.

```vue
<script setup>
import { useTemplateRef } from 'vue'
import { useParallaxLayer } from '@macrulez/inview-vue'

const stage = useTemplateRef('stage')
const back = useParallaxLayer(stage, { speed: 0.2 })
const front = useParallaxLayer(stage, { speed: 1 })
</script>

<template>
  <div ref="stage" class="stage">
    <div class="layer" :style="back.style.value">back</div>
    <div class="layer" :style="front.style.value">front</div>
  </div>
</template>
```

---

## Documentation & links

- 📖 **Full documentation:** [npm.vuecraft.ru/en/packages/inview](https://npm.vuecraft.ru/en/packages/inview/guide/overview.html)
- 🌐 **VueCraft:** [vuecraft.ru/en](https://vuecraft.ru/en)
- 👤 **Author:** [macrulez.ru/en](https://macrulez.ru/en)
- 💻 **GitHub:** [macrulezru/inview](https://github.com/macrulezru/inview)
- 📦 **NPM:** [@macrulez/inview-core](https://www.npmjs.com/package/@macrulez/inview-core)
- 🐛 **Issues:** [github.com/macrulezru/inview/issues](https://github.com/macrulezru/inview/issues)

---

## License

MIT

---

## 💖 Support the project

Open source takes time and effort. If this library saves you time or brings value, consider supporting further development.

<a href="https://donate.cryptocloud.plus/M6O34NIN" target="_blank">
  <img src="https://img.shields.io/badge/Donate-CryptoCloud-8A2BE2?style=for-the-badge&logo=cryptocurrency&logoColor=white" alt="Donate via CryptoCloud">
</a>

Thank you for being part of this journey. ❤️
