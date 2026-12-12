/** Type and spacing shared by a note read as a whole (NoteBody) and edited block by block (EditableBody). */

export const BODY_TEXT = 'space-y-3 text-[15px] leading-relaxed text-paper/90'

/**
 * A note opened on its own page: bigger type and more air, like a reading app (Apple Notes,
 * Bear). Headings and nested lists are sized in em, so they scale with it.
 */
export const READING_TEXT = 'space-y-4 text-[17px] leading-[1.7] text-pretty text-paper/90 sm:text-[18px]'

/** The space above a heading, which sets off a new section. Dropped for the first block. */
export const HEADING_GAP = { 1: 'mt-7', 2: 'mt-6', 3: 'mt-4' } as const
