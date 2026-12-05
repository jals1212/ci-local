// The Program Status Protocol (OSC 7501, draft rev 0.4):
// https://www.superlogical.com/rex/docs/build/program-status.md
// A terminal-agnostic escape sequence a program writes to say what it is
// doing (idle, working, done, blocked, error). It knows nothing of this
// package: any program can use it as it is.

const STATES = new Set(['idle', 'working', 'done', 'blocked', 'error', 'clear'])
const SEGMENT = /^[A-Za-z0-9_.+-]{1,32}$/
const MAX_MSG = 2048
const MAX_TITLE = 192
const MAX_REPORT = 4096
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g

/** An id of at most 8 segments, 128 bytes in all, each of 1-32 of A-Za-z0-9_.+-. */
function validId(id) {
  const segments = id.split('/')
  return Buffer.byteLength(id) <= 128 && segments.length <= 8 && segments.every((segment) => SEGMENT.test(segment))
}

/** `value` without control characters, cut to `max` bytes at a character boundary, as base64. */
function text(value, max) {
  let out = ''
  let bytes = 0
  for (const char of value.replace(CONTROL, '')) {
    bytes += Buffer.byteLength(char)
    if (bytes > max) break
    out += char
  }
  return Buffer.from(out, 'utf8').toString('base64')
}

/**
 * The report for `{ state, id, app, progress, title, msg }`, or null when it
 * is not one the protocol accepts: an unknown state, an id or app outside
 * the grammar, a clear without an id (it would clear every record), or more
 * than 4096 bytes. `progress` (an integer 0-100) counts with working and
 * blocked only; an empty title or msg is left out.
 */
export function programStatusReport({ state, id, app, title, msg, progress }) {
  if (!STATES.has(state)) return null
  if (id !== undefined && !(typeof id === 'string' && validId(id))) return null
  if (id === undefined && state === 'clear') return null
  if (app !== undefined && !(typeof app === 'string' && SEGMENT.test(app))) return null
  const pairs = [`state=${state}`]
  if (id !== undefined) pairs.push(`id=${id}`)
  if (app !== undefined) pairs.push(`app=${app}`)
  if ((state === 'working' || state === 'blocked') && Number.isInteger(progress) && progress >= 0 && progress <= 100) {
    pairs.push(`progress=${progress}`)
  }
  const encodedTitle = text(String(title ?? ''), MAX_TITLE)
  if (encodedTitle) pairs.push(`title=${encodedTitle}`)
  const encodedMsg = text(String(msg ?? ''), MAX_MSG)
  if (encodedMsg) pairs.push(`msg=${encodedMsg}`)
  const report = `\x1b]7501;${pairs.join(':')}\x1b\\`
  return Buffer.byteLength(report) > MAX_REPORT ? null : report
}

/** One write of `report`, when there is one and `stream` is a terminal; false when not or on any error. */
function emit(report, stream) {
  if (report === null || !stream.isTTY) return false
  try {
    stream.write(report)
    return true
  } catch {
    return false
  }
}

/** Reports `status` (see programStatusReport) to the terminal: true when written. Never throws. */
export const programStatusSet = (status, stream = process.stdout) => emit(programStatusReport(status), stream)

/** Removes the record `id` and every one beneath it: true when written. Never throws. */
export const programStatusClear = (id, stream = process.stdout) => emit(programStatusReport({ state: 'clear', id }), stream)
