/**
 * Noticings: listed, saved and deleted like observations, queued so one jotted down on the metro
 * syncs later. main.tsx imports this file up front, so the save defaults exist before waiting
 * saves replay. Never rename the mutation keys: waiting saves are stored under them.
 */
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Noticing, NoticingInput, NoticingLinkKind, NoticingLogEntry } from './noticingTypes'
import { ownVersions, sendChecked } from './ownVersions'
import { queryClient, refreshWhenSynced } from './queryClient'
import { QUEUED } from './sync'

export const noticingKeys = { list: ['noticings'], log: (id: string) => ['noticing-log', id] }

/** `keepMine`: a clash being retried from Couldn't sync, to go over the other device's version. */
export type SaveNoticingVars = { id: string; input: NoticingInput; keepMine?: boolean }
export type LinkNoticingVars = { id: string; kind: NoticingLinkKind; targetId: string; on: boolean }

export const saveNoticingKey = ['noticing', 'save']
export const deleteNoticingKey = ['noticing', 'delete']
export const linkNoticingKey = ['noticing', 'link']

const own = ownVersions('noticing-own-versions')
const LINKS: Record<NoticingLinkKind, 'observation_ids' | 'premise_ids' | 'joke_ids'> = { observations: 'observation_ids', premises: 'premise_ids', jokes: 'joke_ids' }

/** Change the cached list at once, so the screen doesn't wait on the server (or on a signal). */
async function edit(change: (old: Noticing[]) => Noticing[]) {
  await queryClient.cancelQueries({ queryKey: noticingKeys.list })
  queryClient.setQueryData<Noticing[]>(noticingKeys.list, (old = []) => change(old))
}

queryClient.setMutationDefaults(saveNoticingKey, {
  ...QUEUED,
  mutationFn: ({ id, input, keepMine }: SaveNoticingVars) => sendChecked<Noticing>(own, `/api/noticings/${id}`, id, input, keepMine),
  onMutate: ({ id, input }: SaveNoticingVars) => edit((old) => {
    const now = new Date().toISOString()
    const existing = old.find((n) => n.id === id)
    const blank = { title: '', topic_ids: [], starred: false, observation_ids: [], premise_ids: [], joke_ids: [] }
    const next: Noticing = { ...blank, ...existing, ...input, id, version: input.version ?? existing?.version ?? 0, created_at: existing?.created_at ?? input.created_at ?? now, updated_at: now }
    return existing ? old.map((n) => (n.id === id ? next : n)) : [next, ...old]
  }),
  onSettled: (_d: unknown, _e: unknown, { id }: SaveNoticingVars) => refreshWhenSynced(noticingKeys.list, noticingKeys.log(id)),
})

queryClient.setMutationDefaults(deleteNoticingKey, {
  ...QUEUED,
  mutationFn: (id: string) => api<void>(`/api/noticings/${id}`, 'DELETE'),
  onMutate: (id: string) => edit((old) => old.filter((n) => n.id !== id)),
  onSettled: () => refreshWhenSynced(noticingKeys.list),
})

/** Links are their own small save: no words, no version, safe to send twice. */
queryClient.setMutationDefaults(linkNoticingKey, {
  ...QUEUED,
  mutationFn: ({ id, kind, targetId, on }: LinkNoticingVars) => api<void>(`/api/noticings/${id}/links/${kind}/${targetId}`, on ? 'PUT' : 'DELETE'),
  onMutate: ({ id, kind, targetId, on }: LinkNoticingVars) => edit((old) => old.map((n) => {
    if (n.id !== id) return n
    const links = (n[LINKS[kind]] ?? []).filter((t) => t !== targetId)
    return { ...n, [LINKS[kind]]: on ? [...links, targetId] : links }
  })),
  onSettled: () => refreshWhenSynced(noticingKeys.list),
})

export const useNoticings = () => useQuery({ queryKey: noticingKeys.list, queryFn: () => api<Noticing[]>('/api/noticings') })

/** The log is only read when you ask to see it, so it isn't kept for offline. */
export const useNoticingLog = (id: string) =>
  useQuery({ queryKey: noticingKeys.log(id), queryFn: () => api<NoticingLogEntry[]>(`/api/noticings/${id}/log`), staleTime: 0 })

export const useSaveNoticing = () => useMutation<Noticing, Error, SaveNoticingVars>({ mutationKey: saveNoticingKey })
export const useDeleteNoticing = () => useMutation<void, Error, string>({ mutationKey: deleteNoticingKey })
export const useLinkNoticing = () => useMutation<void, Error, LinkNoticingVars>({ mutationKey: linkNoticingKey })
