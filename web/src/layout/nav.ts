/**
 * Every main screen, in one place, so the desktop rail and the phone bar can't drift apart.
 * Desktop lists them all in the rail, in the order an idea travels (noticing, observation, premise,
 * joke, the Arena's topical attempts, set, show) and then the rest. Phone: the bottom bar holds the everyday ones (its Ideas tab
 * opens Noticing, Observations or Premises, see ideas.ts), and everything else sits in the More
 * sheet, grouped by what you're doing, in the rail's order.
 */
import type { LucideIcon } from 'lucide-react'
import { Antenna, AudioLines, Lightbulb, CalendarCheck, GraduationCap, Eye, Home, ListChecks, ListOrdered, Mic, NotebookPen, PenLine, Search, StickyNote, Swords, Trash2 } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Match only this exact path (Home), not everything under it. */
  end?: boolean
  /** One line under the label in the More sheet. */
  hint?: string
}

const home: NavItem = { to: '/', label: 'Home', icon: Home, end: true }
const jokes: NavItem = { to: '/jokes', label: 'Jokes', icon: StickyNote }
const arena: NavItem = { to: '/arena', label: 'Arena', icon: Swords, hint: 'Topical jokes: a headline and your attempts at it' }
const premises: NavItem = { to: '/premises', label: 'Premises', icon: Lightbulb, hint: 'The ideas under your jokes' }
const activity: NavItem = { to: '/activity', label: 'Activity', icon: CalendarCheck, hint: 'Streaks, your calendar, the writing pulse and highlights' }
const sets: NavItem = { to: '/sets', label: 'Sets', icon: ListOrdered, hint: 'Build a setlist and run it on stage' }
const voice: NavItem = { to: '/voice', label: 'Voice notes', icon: AudioLines, hint: 'Record an idea out loud' }
const noticing: NavItem = { to: '/noticing', label: 'Noticing', icon: Antenna, hint: 'The raw thing you caught, before it’s an observation' }
const observations: NavItem = { to: '/observations', label: 'Observations', icon: Eye, hint: 'The exact detail, in one line' }
const brainstorm: NavItem = { to: '/brainstorm', label: 'Brainstorm', icon: PenLine, hint: 'Timed writing sessions' }
const shows: NavItem = { to: '/shows', label: 'Shows', icon: Mic, hint: 'Log a mic and see how sets went' }
const craft: NavItem = { to: '/craft', label: 'Craft', icon: GraduationCap, hint: 'What you know about doing stand-up' }
const watchlist: NavItem = { to: '/watchlist', label: 'Watchlist', icon: ListChecks, hint: 'Routines to study' }
const analysis: NavItem = { to: '/analysis', label: 'Analysis', icon: NotebookPen, hint: 'Your write-ups of sets and jokes' }
const search: NavItem = { to: '/search', label: 'Search', icon: Search, hint: 'Find anything you’ve written' }
const trash: NavItem = { to: '/trash', label: 'Trash', icon: Trash2, hint: 'What you deleted, kept for 30 days' }

/** The desktop rail, top to bottom. */
export const NAV: NavItem[] = [home, search, noticing, observations, premises, jokes, arena, sets, shows, activity, craft, voice, brainstorm, watchlist, analysis, trash]

/** Phone bottom bar: two either side of the + button. Right of it sit Ideas (see BottomBar) and More. */
export const BAR_LEFT: NavItem[] = [home, jokes]

export const MORE_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: 'Find', items: [search] },
  { title: 'Write', items: [arena] },
  { title: 'Perform', items: [sets, shows] },
  { title: 'Progress', items: [activity] },
  { title: 'Study', items: [craft, watchlist, analysis] },
  { title: 'Capture', items: [voice, brainstorm] },
  { title: 'Deleted', items: [trash] },
]

/** Is this pathname inside one of the More screens? Then the More tab shows as current. */
export const inMore = (pathname: string): boolean =>
  MORE_GROUPS.some((g) => g.items.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`)))
