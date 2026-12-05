// The Program Status Protocol (OSC 7501, https://www.superlogical.com/rex/docs/build/program-status.md)
// encoder and emitter (extensions/program-status.js): the exact bytes of a
// report, the limits the protocol sets, and that nothing is written to a
// stream that is not a terminal. Streams are stand-ins: never the real one.

import assert from 'node:assert/strict'
import { test } from 'node:test'

import { programStatusClear, programStatusReport, programStatusSet } from '../extensions/program-status.js'

const b64 = (text) => Buffer.from(text, 'utf8').toString('base64')
const decode = (report, key) => {
  const value = new RegExp(`[:;]${key}=([^:\\x1b]*)`).exec(report)?.[1]
  return value === undefined ? undefined : Buffer.from(value, 'base64').toString('utf8')
}
const stream = (isTTY, fail = false) => {
  const out = { isTTY, writes: [], write(data) { if (fail) throw new Error('EPIPE'); out.writes.push(data); return true } }
  return out
}

test('programStatusReport: the exact bytes, pairs in the order state, id, app, progress, title, msg', () => {
  assert.equal(
    programStatusReport({ state: 'working', id: 'ci', app: 'ci-local', title: 'ci', msg: 'x' }),
    '\x1b]7501;state=working:id=ci:app=ci-local:title=Y2k=:msg=eA==\x1b\\',
  )
  assert.equal(programStatusReport({ state: 'done', id: 'ci', app: 'ci-local' }), '\x1b]7501;state=done:id=ci:app=ci-local\x1b\\')
  assert.equal(programStatusReport({ state: 'clear', id: 'ci' }), '\x1b]7501;state=clear:id=ci\x1b\\')
})

test('programStatusReport: every state of the protocol, and none else', () => {
  for (const state of ['idle', 'working', 'done', 'blocked', 'error', 'clear']) {
    assert.match(programStatusReport({ state, id: 'ci' }), new RegExp(`^\\x1b\\]7501;state=${state}:id=ci\\x1b\\\\$`))
  }
  assert.equal(programStatusReport({ state: 'running', id: 'ci' }), null)
  assert.equal(programStatusReport({ state: '', id: 'ci' }), null)
})

test('programStatusReport: progress only as an integer 0-100 with working or blocked', () => {
  const at = (state, progress) => programStatusReport({ state, id: 'ci', app: 'ci-local', progress })
  assert.equal(at('working', 40), '\x1b]7501;state=working:id=ci:app=ci-local:progress=40\x1b\\')
  assert.equal(at('blocked', 0), '\x1b]7501;state=blocked:id=ci:app=ci-local:progress=0\x1b\\')
  assert.match(at('working', 100), /:progress=100\x1b/)
  for (const progress of [-1, 101, 40.5, NaN, '40', null, undefined]) assert.doesNotMatch(at('working', progress), /progress/)
  for (const state of ['idle', 'done', 'error']) assert.doesNotMatch(at(state, 40), /progress/)
})

test('programStatusReport: an id and an app outside the grammar make no report', () => {
  const ok = (id, app) => programStatusReport({ state: 'working', id, app }) !== null
  assert.equal(ok('a/b', 'ci-local'), true)
  assert.equal(ok('a/b/c/d/e/f/g/h', 'x'), true)
  assert.equal(ok('a/b/c/d/e/f/g/h/i', 'x'), false, 'nine levels')
  assert.equal(ok('x'.repeat(32), 'x'), true)
  assert.equal(ok('x'.repeat(33), 'x'), false, 'a segment of 33')
  assert.equal(ok(`${'x'.repeat(32)}/`.repeat(4).slice(0, -1), 'x'), false, 'over 128 bytes (131)')
  for (const id of ['', 'a b', 'a:b', 'a;b', 'a//b', '/a', 'a/', 'ñ']) assert.equal(ok(id, 'x'), false, JSON.stringify(id))
  for (const app of ['', 'a b', 'a:b', 'x'.repeat(33), 'ñ']) assert.equal(ok('ci', app), false, JSON.stringify(app))
  assert.equal(programStatusReport({ state: 'clear' }), null, 'a clear with no id would clear every record')
})

test('programStatusReport: control characters are stripped from title and msg', () => {
  const report = programStatusReport({ state: 'working', id: 'ci', title: 'a\nb\tc\x00d\x7fe\x85f\x9fg', msg: 'one\r\ntwo\x1b[31m' })
  assert.equal(decode(report, 'title'), 'abcdefg')
  assert.equal(decode(report, 'msg'), 'onetwo[31m')
})

test('programStatusReport: msg is cut at 2048 bytes and title at 192, on a character boundary', () => {
  const msg = decode(programStatusReport({ state: 'working', id: 'ci', msg: 'x'.repeat(5000) }), 'msg')
  assert.equal(Buffer.byteLength(msg), 2048)
  const title = decode(programStatusReport({ state: 'working', id: 'ci', title: 'y'.repeat(500) }), 'title')
  assert.equal(Buffer.byteLength(title), 192)
  // 3-byte characters: 2048 bytes holds 682 of them (2046 bytes), never half of one.
  const wide = decode(programStatusReport({ state: 'working', id: 'ci', msg: '✓'.repeat(1000) }), 'msg')
  assert.equal(wide, '✓'.repeat(682))
  assert.equal(decode(programStatusReport({ state: 'working', id: 'ci', msg: 'x'.repeat(2048) }), 'msg').length, 2048)
})

test('programStatusReport: an empty title or msg (or one only of control characters) is left out', () => {
  assert.equal(programStatusReport({ state: 'done', id: 'ci', title: '', msg: '\n\t' }), '\x1b]7501;state=done:id=ci\x1b\\')
})

test('programStatusReport: the largest legal report is under 4096 bytes, and the base64 stays in the value set', () => {
  const report = programStatusReport({ state: 'working', id: Array(4).fill('x'.repeat(32)).join('/').slice(0, 128), app: 'a'.repeat(32), progress: 100, title: 'ñ'.repeat(500), msg: 'é'.repeat(5000) })
  assert.ok(Buffer.byteLength(report) < 4096, String(Buffer.byteLength(report)))
  assert.match(report.slice(7, -2), /^[A-Za-z0-9_.,+/=:-]*$/)
})

test('programStatusSet and programStatusClear: one write of the exact bytes to a terminal', () => {
  const tty = stream(true)
  assert.equal(programStatusSet({ state: 'error', id: 'ci', app: 'ci-local', title: 'ci', msg: 'x' }, tty), true)
  assert.deepEqual(tty.writes, ['\x1b]7501;state=error:id=ci:app=ci-local:title=Y2k=:msg=eA==\x1b\\'])
  assert.equal(programStatusClear('ci', tty), true)
  assert.deepEqual(tty.writes.slice(1), ['\x1b]7501;state=clear:id=ci\x1b\\'])
})

test('programStatusSet and programStatusClear: nothing written to a stream that is not a terminal, or for a bad report', () => {
  for (const isTTY of [false, undefined]) {
    const pipe = stream(isTTY)
    assert.equal(programStatusSet({ state: 'working', id: 'ci' }, pipe), false)
    assert.equal(programStatusClear('ci', pipe), false)
    assert.deepEqual(pipe.writes, [])
  }
  const tty = stream(true)
  assert.equal(programStatusSet({ state: 'nope', id: 'ci' }, tty), false)
  assert.equal(programStatusSet({ state: 'working', id: 'a b' }, tty), false)
  assert.equal(programStatusClear('a b', tty), false)
  assert.deepEqual(tty.writes, [])
})

test('programStatusSet and programStatusClear: a write that throws is false, never thrown', () => {
  const broken = stream(true, true)
  assert.equal(programStatusSet({ state: 'working', id: 'ci' }, broken), false)
  assert.equal(programStatusClear('ci', broken), false)
})
