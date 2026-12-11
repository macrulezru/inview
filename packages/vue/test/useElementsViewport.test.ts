import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { nextTick, ref, reactive } from 'vue'
import { useElementsViewport } from '../src/useElementsViewport'
import { installRafMock } from './mocks/raf'
import { withSetup } from './helpers/withSetup'

function setRect(el: HTMLElement, rect: Partial<DOMRect>) {
  el.getBoundingClientRect = () =>
    ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {}, ...rect }) as DOMRect
}

function makeEl(rect: Partial<DOMRect>) {
  const el = document.createElement('div')
  setRect(el, rect)
  return el
}

describe('useElementsViewport', () => {
  let raf: ReturnType<typeof installRafMock>

  beforeEach(() => {
    raf = installRafMock()
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true })
  })

  afterEach(() => {
    raf.restore()
  })

  it('tracks a Record of elements keyed by id', async () => {
    const hero = makeEl({ top: 300, height: 100 })
    const mid = makeEl({ top: 0, height: 100 })
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ hero, mid })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()

    expect(result.value.hero.rect.top).toBe(300)
    expect(result.value.hero.viewportProgress).toBeGreaterThan(0)
    expect(result.value.mid.rect.top).toBe(0)
    expect(result.value.mid.distanceFromCenter).toBeDefined()

    wrapper.unmount()
  })

  it('recomputes every tracked element on the shared rAF loop', async () => {
    const hero = makeEl({ top: 600, height: 100 })
    const mid = makeEl({ top: 600, height: 100 })
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ hero, mid })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()

    setRect(hero, { top: 0, height: 100 })
    setRect(mid, { top: 100, height: 100 })
    raf.flush()

    expect(result.value.hero.rect.top).toBe(0)
    expect(result.value.mid.rect.top).toBe(100)

    wrapper.unmount()
  })

  it('adds a tracker when a v-for node appears in the record', async () => {
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({})
    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()

    expect(result.value).toEqual({})

    const hero = makeEl({ top: 300, height: 100 })
    sceneNodeRefs.value.hero = hero
    await nextTick()

    expect(result.value.hero.rect.top).toBe(300)
    expect(result.value.hero.viewportProgress).toBeGreaterThan(0)

    wrapper.unmount()
  })

  it('destroys the tracker and drops the key when a node is removed', async () => {
    const hero = makeEl({ top: 300, height: 100 })
    const mid = makeEl({ top: 0, height: 100 })
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ hero, mid })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()

    delete sceneNodeRefs.value.hero
    await nextTick()

    expect(result.value.hero).toBeUndefined()
    expect(result.value.mid.rect.top).toBe(0)

    setRect(hero, { top: 0, height: 100 })
    setRect(mid, { top: 50, height: 100 })
    raf.flush()

    expect(result.value.hero).toBeUndefined()
    expect(result.value.mid.rect.top).toBe(50)

    wrapper.unmount()
  })

  it('replaces the tracker when the element at a key changes', async () => {
    const first = makeEl({ top: 300, height: 100 })
    const second = makeEl({ top: 0, height: 100 })
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ hero: first })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()
    expect(result.value.hero.rect.top).toBe(300)

    sceneNodeRefs.value.hero = second
    await nextTick()
    expect(result.value.hero.rect.top).toBe(0)

    setRect(first, { top: 10, height: 100 })
    raf.flush()
    expect(result.value.hero.rect.top).toBe(0)

    wrapper.unmount()
  })

  it('stops recomputing after unmount', async () => {
    const hero = makeEl({ top: 300, height: 100 })
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ hero })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()
    wrapper.unmount()

    setRect(hero, { top: 0, height: 100 })
    raf.flush()

    expect(result.value.hero.rect.top).toBe(300)
  })

  it('skips nullish record values', async () => {
    const hero = makeEl({ top: 300, height: 100 })
    const sceneNodeRefs = ref<Record<string, HTMLElement | null>>({ hero, gone: null })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs))
    await nextTick()

    expect(result.value.hero.rect.top).toBe(300)
    expect(result.value.gone).toBeUndefined()

    wrapper.unmount()
  })

  it('tracks an array of elements by index, including holes', async () => {
    const a = makeEl({ top: 300, height: 100 })
    const b = makeEl({ top: 0, height: 100 })
    const targets = ref<Array<HTMLElement | null>>([a, null, b])

    const { result, wrapper } = withSetup(() => useElementsViewport(targets))
    await nextTick()

    expect(result.value).toHaveLength(3)
    expect(result.value[0]?.rect.top).toBe(300)
    expect(result.value[1]).toBeUndefined()
    expect(result.value[2]?.rect.top).toBe(0)

    wrapper.unmount()
  })

  it('grows and shrinks the array result as items are added and removed', async () => {
    const a = makeEl({ top: 300, height: 100 })
    const b = makeEl({ top: 0, height: 100 })
    const targets = ref<HTMLElement[]>([a])

    const { result, wrapper } = withSetup(() => useElementsViewport(targets))
    await nextTick()
    expect(result.value).toHaveLength(1)

    targets.value = [a, b]
    await nextTick()
    expect(result.value).toHaveLength(2)
    expect(result.value[1]?.rect.top).toBe(0)

    targets.value = [b]
    await nextTick()
    expect(result.value).toHaveLength(1)
    expect(result.value[0]?.rect.top).toBe(0)

    wrapper.unmount()
  })

  it('tracks a reactive Map keyed by string id', async () => {
    const hero = makeEl({ top: 300, height: 100 })
    const nodes = reactive(new Map<string, HTMLElement>([['hero', hero]]))

    const { result, wrapper } = withSetup(() => useElementsViewport(nodes))
    await nextTick()
    expect(result.value.hero.rect.top).toBe(300)

    const mid = makeEl({ top: 0, height: 100 })
    nodes.set('mid', mid)
    await nextTick()
    expect(result.value.mid.rect.top).toBe(0)

    nodes.delete('hero')
    await nextTick()
    expect(result.value.hero).toBeUndefined()

    wrapper.unmount()
  })

  it('measures viewportProgress relative to a root container instead of the window', async () => {
    const root = makeEl({ top: 100, height: 400 })
    const el = makeEl({ top: 500, height: 100 }) // sits exactly at root's bottom edge
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ panel: el })

    const { result, wrapper } = withSetup(() =>
      useElementsViewport(sceneNodeRefs, { root: ref(root) })
    )
    await nextTick()

    expect(result.value.panel.viewportProgress).toBe(0)
    expect(result.value.panel.rect.top).toBe(500)

    wrapper.unmount()
  })

  it('recreates trackers when root changes', async () => {
    const rootA = makeEl({ top: 100, height: 400 })
    const rootB = makeEl({ top: 0, height: 200 })
    const el = makeEl({ top: 500, height: 100 })
    const root = ref<HTMLElement | null>(rootA)
    const sceneNodeRefs = ref<Record<string, HTMLElement>>({ panel: el })

    const { result, wrapper } = withSetup(() => useElementsViewport(sceneNodeRefs, { root }))
    await nextTick()
    expect(result.value.panel.viewportProgress).toBe(0)

    root.value = rootB
    await nextTick()
    // frame height 200, el top 500 → traveled = 200 - 500 = -300 → clamped to 0
    expect(result.value.panel.viewportProgress).toBe(0)

    setRect(el, { top: 0, height: 100 })
    raf.flush()
    expect(result.value.panel.rect.top).toBe(0)
    expect(result.value.panel.viewportProgress).toBeGreaterThan(0)

    wrapper.unmount()
  })
})
