/**
 * The phone home page: how far the visitor has to scroll before each piece of text shows. Pure arithmetic, so it can
 * be checked without a browser.
 */

/** A piece starts to appear when its top rises past this height of the screen. */
const LINE = 0.86
/** The last pieces of the page cannot rise that far, so they finish this far before the end. */
const SPARE = 80
/** Scroll distance over which a word, and a whole block (heading, card, photo), appear. */
export const WORD_LENGTH = 40
export const BLOCK_LENGTH = 130

export const share = (value: number) => Math.max(0, Math.min(1, value))

/**
 * The scrolled distance at which a piece starts to appear. `top` is its distance from the top of the page, `view` the
 * screen's height and `most` the furthest the page can be scrolled.
 */
export function revealStart(top: number, view: number, most: number, length: number) {
  return Math.min(top - view * LINE, most - length - SPARE)
}
