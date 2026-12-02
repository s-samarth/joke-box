/**
 * Renders a screen to HTML for a test, the way JokeList.test.tsx does: no browser, no requests.
 * The cache is filled up front with made-up data (test/demo.ts), so every useQuery answers from it.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import { FeedbackProvider } from '../components/ui/feedback'
import { CaptureProvider } from '../features/capture/CaptureProvider'

/** Cache entries: [query key, data]. */
export type Seed = [readonly unknown[], unknown][]

export function seeded(seed: Seed) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  for (const [key, data] of seed) qc.setQueryData(key, data)
  return qc
}

/** A media query against a screen `width` px wide with a mouse: enough for useMedia. */
const matches = (query: string, width: number) =>
  [...query.matchAll(/\((min|max)-width:\s*(\d+)px\)/g)].every(([, side, px]) => (side === 'min' ? width >= +px : width <= +px)) && !query.includes('coarse')

/** A window that's only good for reading the screen size, and storage that forgets. */
function stubBrowser(width: number) {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k), clear: () => store.clear(),
  })
  vi.stubGlobal('getComputedStyle', () => ({ fontSize: '16px' }))
  vi.stubGlobal('document', { documentElement: {}, getElementById: () => null, addEventListener() {}, removeEventListener() {} })
  vi.stubGlobal('window', {
    innerWidth: width, innerHeight: 900, localStorage: globalThis.localStorage,
    matchMedia: (q: string) => ({ matches: matches(q, width), media: q, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, getComputedStyle: globalThis.getComputedStyle,
  })
}

interface Options {
  seed?: Seed
  /** The pattern the screen sits under in App.tsx. */
  route?: string
  /** The address being opened. */
  at?: string
  /** Screen width in px: 1440 a MacBook (the default), 1024 an iPad, 390 a phone. */
  width?: number
}

export function renderAt(element: ReactElement, { seed = [], route = '*', at = '/', width = 1440 }: Options = {}) {
  stubBrowser(width)
  try {
    return markup(element, seed, route, at)
  } finally {
    vi.unstubAllGlobals()
  }
}

function markup(element: ReactElement, seed: Seed, route: string, at: string) {
  return renderToStaticMarkup(
    <QueryClientProvider client={seeded(seed)}>
      <MemoryRouter initialEntries={[at]}>
        <FeedbackProvider>
          <CaptureProvider><Routes><Route path={route} element={element} /></Routes></CaptureProvider>
        </FeedbackProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** The text of the HTML, tags dropped and spaces squeezed, for checks that read like the screen. */
export const textOf = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
