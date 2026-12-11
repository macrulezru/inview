import { onUnmounted, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import {
  createElementTracker,
  type ElementTracker,
  type ElementTrackerState,
} from '@macrulez/inview-core'
import type { UseElementViewportOptions } from './useElementViewport'

export type UseElementsViewportOptions = UseElementViewportOptions

export type UseElementsViewportSnapshot = ElementTrackerState

type ElementRef = HTMLElement | null | undefined
type ElementRecord = Record<string, ElementRef>
type ElementList = ReadonlyArray<ElementRef>
type ElementMap = ReadonlyMap<PropertyKey, ElementRef>
type ElementCollection = ElementRecord | ElementList | ElementMap

interface TrackerEntry {
  el: HTMLElement
  root: Element | null
  tracker: ElementTracker
  unsubscribe: () => void
}

type Kind = 'record' | 'array'

/**
 * Batch viewport-position tracking for a reactive map or list of elements —
 * one `createElementTracker` per live node, all sharing the package rAF loop.
 *
 * Pass a `Ref<Record<string, HTMLElement>>` filled from `v-for` `:ref`
 * callbacks (the usual parent-owned scene graph), an array of elements, or
 * a `Map`. Results are keyed like the input: a record of snapshots for a
 * record/map, an array (with holes for null slots) for a list.
 *
 * Trackers are created and destroyed as keys appear and disappear, and
 * all remaining trackers are torn down on unmount. Do not call
 * `useElementViewport` inside a parent `v-for`; this is the supported
 * batch path.
 */
export function useElementsViewport(
  targets: MaybeRefOrGetter<ElementList>,
  options?: UseElementsViewportOptions
): Ref<Array<UseElementsViewportSnapshot | undefined>>
export function useElementsViewport(
  targets: MaybeRefOrGetter<ElementMap>,
  options?: UseElementsViewportOptions
): Ref<Record<string, UseElementsViewportSnapshot>>
export function useElementsViewport(
  targets: MaybeRefOrGetter<ElementRecord>,
  options?: UseElementsViewportOptions
): Ref<Record<string, UseElementsViewportSnapshot>>
export function useElementsViewport(
  targets: MaybeRefOrGetter<ElementCollection>,
  options: UseElementsViewportOptions = {}
): Ref<Record<string, UseElementsViewportSnapshot> | Array<UseElementsViewportSnapshot | undefined>> {
  const snapshots = shallowRef<
    Record<string, UseElementsViewportSnapshot> | Array<UseElementsViewportSnapshot | undefined>
  >({})

  const trackers = new Map<string, TrackerEntry>()
  let kind: Kind = 'record'
  let arrayLength = 0
  let syncing = false

  function teardownOne(key: string) {
    const entry = trackers.get(key)
    if (!entry) return
    entry.unsubscribe()
    entry.tracker.destroy()
    trackers.delete(key)
  }

  function teardownAll() {
    for (const key of [...trackers.keys()]) teardownOne(key)
  }

  function publish() {
    if (kind === 'array') {
      const next: Array<UseElementsViewportSnapshot | undefined> = Array.from({
        length: arrayLength,
      })
      for (const [key, entry] of trackers) {
        next[Number(key)] = entry.tracker.getState()
      }
      snapshots.value = next
      return
    }

    const next: Record<string, UseElementsViewportSnapshot> = {}
    for (const [key, entry] of trackers) {
      next[key] = entry.tracker.getState()
    }
    snapshots.value = next
  }

  function patchKey(key: string, state: UseElementsViewportSnapshot) {
    if (syncing) return
    if (kind === 'array') {
      const current = Array.isArray(snapshots.value) ? snapshots.value : []
      const index = Number(key)
      const next = current.slice()
      if (next.length < arrayLength) next.length = arrayLength
      next[index] = state
      snapshots.value = next
      return
    }
    const current = Array.isArray(snapshots.value) ? {} : snapshots.value
    snapshots.value = { ...current, [key]: state }
  }

  function sync() {
    const value = toValue(targets)
    const root = toValue(options.root) ?? null
    const next = new Map<string, HTMLElement>()

    if (Array.isArray(value)) {
      kind = 'array'
      arrayLength = value.length
      value.forEach((el, index) => {
        if (el) next.set(String(index), el)
      })
    } else if (value instanceof Map) {
      kind = 'record'
      arrayLength = 0
      for (const [key, el] of value) {
        if (el) next.set(String(key), el)
      }
    } else {
      kind = 'record'
      arrayLength = 0
      if (value && typeof value === 'object') {
        for (const [key, el] of Object.entries(value)) {
          if (el) next.set(key, el)
        }
      }
    }

    if (typeof window === 'undefined') {
      snapshots.value = kind === 'array' ? Array.from({ length: arrayLength }) : {}
      return
    }

    syncing = true
    try {
      for (const key of [...trackers.keys()]) {
        const el = next.get(key)
        const entry = trackers.get(key)
        if (!el || !entry || entry.el !== el || entry.root !== root) teardownOne(key)
      }

      for (const [key, el] of next) {
        if (trackers.has(key)) continue
        const tracker = createElementTracker(el, { root })
        const unsubscribe = tracker.subscribe((state) => {
          patchKey(key, state)
        })
        trackers.set(key, { el, root, tracker, unsubscribe })
      }

      publish()
    } finally {
      syncing = false
    }
  }

  watch(
    () => {
      const value = toValue(targets)
      const root = toValue(options.root) ?? null
      if (Array.isArray(value)) return [root, 'a', value.length, ...value]
      if (value instanceof Map) {
        const entries = [...value.entries()]
        return [root, 'm', entries.length, ...entries.flat()]
      }
      const record = (value ?? {}) as ElementRecord
      const keys = Object.keys(record)
      return [root, 'r', keys.length, ...keys, ...keys.map((key) => record[key])]
    },
    sync,
    { immediate: true, deep: false }
  )
  onUnmounted(teardownAll)

  return snapshots
}
