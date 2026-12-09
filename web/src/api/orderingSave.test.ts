/**
 * Dragging a list into a new order (ordering.ts): it moves on screen at once, the order is sent,
 * and if the save fails the list jumps back to how it was. Made-up topics and statuses.
 */
import { MutationObserver, type MutationOptions } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReorderStatuses, useReorderSubtopics, useReorderTopics } from './ordering'
import { keys, queryClient } from './queryClient'
import type { Named, Topic } from './types'

// The hooks hand their options to useMutation: run those options here, without React.
vi.mock('@tanstack/react-query', async (load) => ({
  ...(await load<typeof import('@tanstack/react-query')>()),
  useMutation: (options: unknown) => options,
}))

const topic = (id: string, more: Partial<Topic> = {}) => ({ id, name: `Fake ${id}`, is_system: false, subtopics: [], ...more }) as unknown as Topic
const named = (id: string, name = `Fake ${id}`) => ({ id, name }) as Named
const ids = (list: { id: string }[] | undefined) => list?.map((x) => x.id)

let sent: { path: string; body: unknown }[] = []
/** The server; with `hold`, it answers only once `release` is called. */
function server(ok: boolean, hold?: Promise<void>) {
  sent = []
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    sent.push({ path, body: JSON.parse(init.body as string) })
    await hold
    return ok ? new Response(null, { status: 204 }) : Response.json({ detail: 'Fake refusal' }, { status: 400 })
  })
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const run = <T,>(options: unknown, vars: T) => new MutationObserver(queryClient, options as MutationOptions<void, Error, T, any>).mutate(vars)

afterEach(() => {
  queryClient.clear()
  vi.unstubAllGlobals()
})

describe('reordering', () => {
  it('moves the list at once, keeps Random first, and sends only the ids you moved', async () => {
    let release = () => {}
    server(true, new Promise<void>((done) => { release = done }))
    queryClient.setQueryData(keys.topics, [topic('random', { is_system: true }), topic('a'), topic('b'), topic('c')])
    const saving = run(useReorderTopics(), ['c', 'a', 'b'])
    await vi.waitFor(() => expect(sent).toHaveLength(1)) // sent, and not yet answered
    expect(ids(queryClient.getQueryData<Topic[]>(keys.topics))).toEqual(['random', 'c', 'a', 'b'])
    release()
    await saving
    expect(sent).toEqual([{ path: '/api/topics/order', body: { ids: ['c', 'a', 'b'] } }])
  })

  it('jumps back to the order it had when the save fails', async () => {
    server(false)
    queryClient.setQueryData(keys.topics, [topic('random', { is_system: true }), topic('a'), topic('b')])
    await expect(run(useReorderTopics(), ['b', 'a'])).rejects.toThrow()
    expect(ids(queryClient.getQueryData<Topic[]>(keys.topics))).toEqual(['random', 'a', 'b'])
  })

  it("reorders one topic's subtopics and leaves the other topics alone", async () => {
    server(true)
    const subs = [named('s1'), named('s2')]
    queryClient.setQueryData(keys.topics, [topic('a', { subtopics: subs } as Partial<Topic>), topic('b', { subtopics: subs } as Partial<Topic>)])
    await run(useReorderSubtopics(), { topicId: 'a', ids: ['s2', 's1'] })
    const [a, b] = queryClient.getQueryData<Topic[]>(keys.topics) ?? []
    expect(ids(a.subtopics)).toEqual(['s2', 's1'])
    expect(ids(b.subtopics)).toEqual(['s1', 's2'])
    expect(sent[0].path).toBe('/api/topics/a/subtopics/order')
  })

  it('keeps the default status first, wherever the ids put the others', async () => {
    server(true)
    queryClient.setQueryData(keys.statuses, [named('x', 'Fake later'), named('d', 'Draft'), named('y', 'Fake sooner')])
    await run(useReorderStatuses(), ['y', 'x'])
    expect(ids(queryClient.getQueryData<Named[]>(keys.statuses))).toEqual(['d', 'y', 'x'])
  })

  it('leaves an empty cache empty rather than inventing a list', async () => {
    server(true)
    await run(useReorderTopics(), ['a'])
    expect(queryClient.getQueryData(keys.topics)).toBeUndefined()
  })
})
