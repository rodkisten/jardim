const SCORE_CONTINUE_MATCH = 1
const SCORE_SPACE_WORD_JUMP = 0.9
const SCORE_NON_SPACE_WORD_JUMP = 0.8
const SCORE_CHARACTER_JUMP = 0.17
const SCORE_TRANSPOSITION = 0.1

const PENALTY_SKIPPED = 0.999
const PENALTY_CASE_MISMATCH = 0.9999
const PENALTY_NOT_COMPLETE = 0.99

const CHAR_SPACE = 32 // ' '
const CHAR_HYPHEN = 45 // '-'

export type PreparedScoreTarget = {
  raw: string
  normalized: string
}

export type PreparedScoreQuery = {
  raw: string
  normalized: string
}

function isGapChar(code: number): boolean {
  return (
    code === 92 || // \
    code === 47 || // /
    code === 95 || // _
    code === 43 || // +
    code === 46 || // .
    code === 35 || // #
    code === 34 || // "
    code === 64 || // @
    code === 91 || // [
    code === 40 || // (
    code === 123 || // {
    code === 38 // &
  )
}

function isSpaceChar(code: number): boolean {
  return code === CHAR_SPACE || code === CHAR_HYPHEN || (code >= 9 && code <= 13)
}

function countCharsBetween(str: string, start: number, end: number, predicate: (code: number) => boolean): number {
  let count = 0
  for (let i = start; i < end; i++) {
    if (predicate(str.charCodeAt(i))) {
      count++
    }
  }
  return count
}

export function formatInput(str: string): string {
  const normalized = str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  let result = ''
  let changed = false

  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i)
    if (code === CHAR_HYPHEN || (code >= 9 && code <= 13)) {
      result += ' '
      changed = true
    } else {
      result += normalized[i]
    }
  }

  return changed ? result : normalized
}

/** Pre-computes normalized target string once on item mount/update. */
export function prepareScoreTarget(value: string, aliases?: readonly string[]): PreparedScoreTarget {
  const raw = aliases && aliases.length > 0 ? `${value} ${aliases.join(' ')}` : value
  return {
    raw,
    normalized: formatInput(raw),
  }
}

/** Pre-computes normalized search query once per keystroke. */
export function prepareScoreQuery(search: string): PreparedScoreQuery {
  return {
    raw: search,
    normalized: formatInput(search),
  }
}

function commandScoreInner(
  str: string,
  abbr: string,
  lowerStr: string,
  lowerAbbr: string,
  strIdx: number,
  abbrIdx: number,
  memo: Float64Array,
  abbrStride: number,
): number {
  const abbrLen = abbr.length
  const strLen = str.length

  if (abbrIdx === abbrLen) {
    return strIdx === strLen ? SCORE_CONTINUE_MATCH : PENALTY_NOT_COMPLETE
  }

  const memoIdx = strIdx * abbrStride + abbrIdx
  const cached = memo[memoIdx]
  if (cached !== -1) {
    return cached
  }

  const abbrChar = lowerAbbr.charAt(abbrIdx)
  let index = lowerStr.indexOf(abbrChar, strIdx)
  let highScore = 0

  while (index >= 0) {
    let score = commandScoreInner(str, abbr, lowerStr, lowerAbbr, index + 1, abbrIdx + 1, memo, abbrStride)

    if (score > highScore) {
      if (index === strIdx) {
        score *= SCORE_CONTINUE_MATCH
      } else {
        const prevCode = str.charCodeAt(index - 1)
        if (isGapChar(prevCode)) {
          score *= SCORE_NON_SPACE_WORD_JUMP
          if (strIdx > 0) {
            const wordBreaks = countCharsBetween(str, strIdx, index - 1, isGapChar)
            if (wordBreaks > 0) {
              score *= Math.pow(PENALTY_SKIPPED, wordBreaks)
            }
          }
        } else if (isSpaceChar(prevCode)) {
          score *= SCORE_SPACE_WORD_JUMP
          if (strIdx > 0) {
            const spaceBreaks = countCharsBetween(str, strIdx, index - 1, isSpaceChar)
            if (spaceBreaks > 0) {
              score *= Math.pow(PENALTY_SKIPPED, spaceBreaks)
            }
          }
        } else {
          score *= SCORE_CHARACTER_JUMP
          if (strIdx > 0) {
            score *= Math.pow(PENALTY_SKIPPED, index - strIdx)
          }
        }
      }

      if (str.charCodeAt(index) !== abbr.charCodeAt(abbrIdx)) {
        score *= PENALTY_CASE_MISMATCH
      }
    }

    if (
      abbrIdx + 1 < abbrLen &&
      index > 0 &&
      ((score < SCORE_TRANSPOSITION && lowerStr.charCodeAt(index - 1) === lowerAbbr.charCodeAt(abbrIdx + 1)) ||
        (lowerAbbr.charCodeAt(abbrIdx + 1) === lowerAbbr.charCodeAt(abbrIdx) &&
          lowerStr.charCodeAt(index - 1) !== lowerAbbr.charCodeAt(abbrIdx)))
    ) {
      const transposedScore = commandScoreInner(str, abbr, lowerStr, lowerAbbr, index + 1, abbrIdx + 2, memo, abbrStride)
      const weightedTransposed = transposedScore * SCORE_TRANSPOSITION
      if (weightedTransposed > score) {
        score = weightedTransposed
      }
    }

    if (score > highScore) {
      highScore = score
    }

    index = lowerStr.indexOf(abbrChar, index + 1)
  }

  memo[memoIdx] = highScore
  return highScore
}

let sharedMemo = new Float64Array(2048)

/** Fast scoring path using pre-normalized target and query. */
export function scorePrepared(target: PreparedScoreTarget, query: PreparedScoreQuery): number {
  if (!query.raw) return 1
  if (!target.raw) return 0
  if (target.normalized.length < query.normalized.length) return 0

  const abbrStride = query.raw.length + 1
  const requiredSize = (target.raw.length + 1) * abbrStride

  if (sharedMemo.length < requiredSize) {
    sharedMemo = new Float64Array(Math.max(requiredSize, sharedMemo.length * 2))
  }
  sharedMemo.fill(-1, 0, requiredSize)

  return commandScoreInner(
    target.raw,
    query.raw,
    target.normalized,
    query.normalized,
    0,
    0,
    sharedMemo,
    abbrStride,
  )
}

/** Backward-compatible default filter signature `(value, search, keywords) => number`. */
export function commandScore(string: string, abbreviation: string, aliases?: readonly string[]): number {
  if (!abbreviation) return 1
  if (!string && (!aliases || aliases.length === 0)) return 0
  return scorePrepared(prepareScoreTarget(string, aliases), prepareScoreQuery(abbreviation))
}
