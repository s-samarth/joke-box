/**
 * Arena stories: listed, saved and deleted like noticings, queued so a headline worked on the
 * metro syncs later. main.tsx imports this file up front, so the save defaults exist before
 * waiting saves replay. Never rename the mutation keys: waiting saves are stored under them.
 */
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { ArenaInput, ArenaStory } from './arenaTypes'
import { ownVersions, sendChecked } from './ownVersions'
import { queryClient, refreshWhenSynced } from './queryClient'
import { QUEUED } from './sync'

export const arenaKeys = { list: ['arena'] }

/** `keepMine`: a clash being retried from Couldn't sync, to go over the other device's version. */
export type SaveArenaVars = { id: string; input: ArenaInput; keepMine?: boolean }

export const saveArenaKey = ['arena', 'save']
export const deleteArenaKey = ['arena', 'delete']

const own = ownVersions('arena-own-versions')

/** Change the cached list at once, so the screen doesn't wait on the server (or on a signal). */
async function edit(change: (old: ArenaStory[]) => ArenaStory[]) {
  await queryClient.cancelQueries({ queryKey: arenaKeys.list })
  queryClient.setQueryData<ArenaStory[]>(arenaKeys.list, (old = []) => change(old))
}

queryClient.setMutationDefaults(saveArenaKey, {
  ...QUEUED,
  mutationFn: ({ id, input, keepMine }: SaveArenaVars) => sendChecked<ArenaStory>(own, `/api/arena/${id}`, id, input, keepMine),
  onMutate: ({ id, input }: SaveArenaVars) => edit((old) => {
    const now = new Date().toISOString()
    const existing = old.find((s) => s.id === id)
    const blank = { headline: '', link: '', items: [] }
    const next: ArenaStory = { ...blank, ...existing, ...input, id, version: input.version ?? existing?.version ?? 0, created_at: existing?.created_at ?? input.created_at ?? now, updated_at: now }
    return existing ? old.map((s) => (s.id === id ? next : s)) : [next, ...old]
  }),
  onSettled: () => refreshWhenSynced(arenaKeys.list),
})

queryClient.setMutationDefaults(deleteArenaKey, {
  ...QUEUED,
  mutationFn: (id: string) => api<void>(`/api/arena/${id}`, 'DELETE'),
  onMutate: (id: string) => edit((old) => old.filter((s) => s.id !== id)),
  onSettled: () => refreshWhenSynced(arenaKeys.list),
})

export const useArena = () => useQuery({ queryKey: arenaKeys.list, queryFn: () => api<ArenaStory[]>('/api/arena') })
export const useSaveArena = () => useMutation<ArenaStory, Error, SaveArenaVars>({ mutationKey: saveArenaKey })
export const useDeleteArena = () => useMutation<void, Error, string>({ mutationKey: deleteArenaKey })
