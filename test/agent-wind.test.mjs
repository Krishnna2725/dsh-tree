// dsh-tree — agent wind tests.
//
// Node built-in test runner, ESM, zero dependencies:
//   node --test test/agent-wind.test.mjs
//
// Run start and reasoning length are the only agent signals that drive wind.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/plugin/client.js', import.meta.url), 'utf8')
const start = source.indexOf('    const AGENT_WIND = {')
const end = source.indexOf('    let styleOwner = 0')
assert.ok(start > 0 && end > start, 'agent wind block should be found')
const block = source.slice(start, end)
const makeRuntime = new Function(
  'document', 'performance', 'setTimeout', 'clearTimeout',
  block + '\nreturn { AGENT_WIND, reasoningChars, createAgentWind }',
)

function createHarness() {
  let now = 0
  let nextTimerId = 1
  const timers = new Map()
  const fakeDocument = {
    hidden: false,
    listeners: new Map(),
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set())
      this.listeners.get(type).add(fn)
    },
    removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn) },
    dispatch(type) { for (const fn of this.listeners.get(type) || []) fn() },
  }
  const fakeSetTimeout = (fn, delay) => {
    const id = nextTimerId++
    timers.set(id, { at: now + delay, fn })
    return id
  }
  function advance(ms) {
    const until = now + ms
    for (;;) {
      let nextId = 0
      let next = null
      for (const [id, timer] of timers) {
        if (timer.at <= until && (!next || timer.at < next.at)) {
          next = timer
          nextId = id
        }
      }
      if (!next) break
      timers.delete(nextId)
      now = next.at
      next.fn()
    }
    now = until
  }
  class Observable {
    constructor(value) { this.value = value; this.subs = new Set() }
    getSnapshot() { return this.value }
    subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn) }
    emit(value) { this.value = value; for (const fn of [...this.subs]) fn(value) }
  }
  function createSession() {
    return {
      value: { running: false },
      subs: new Set(),
      getSnapshot() { return this.value },
      subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn) },
      setRunning(next) {
        this.value = { running: next }
        for (const fn of [...this.subs]) fn()
      },
    }
  }
  function createEventSource() {
    let revision = 0
    return {
      value: { revision, entries: [], hasMore: false, change: { kind: 'replace', entries: [] } },
      subs: new Set(),
      getSnapshot() { return this.value },
      subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn) },
      emit(change) {
        revision += 1
        this.value = { revision, entries: change.entries || [], hasMore: false, change }
        for (const fn of [...this.subs]) fn()
      },
      appendChunk(chunk) {
        this.emit({
          kind: 'append',
          entries: [{ type: 'transient', event: { type: 'assistant/live-chunk', data: { chunk } } }],
        })
      },
    }
  }
  const current = new Observable({ key: 'main' })
  const sessions = {
    main: { session: createSession(), eventSource: createEventSource() },
    other: { session: createSession(), eventSource: createEventSource() },
  }
  sessions.other.session.setRunning(true)
  const levels = []
  const gusts = []
  const rt = {
    ready: true,
    agentLevel: 0,
    engine: {
      setAgentWind(level) { levels.push(level) },
      triggerAgentGust(strength) { gusts.push(strength) },
    },
  }
  const ctx = {
    sessions: { binding: id => sessions[id] },
    uiSession: { adapter: { current } },
  }
  const runtime = makeRuntime(fakeDocument, () => now, fakeSetTimeout, id => timers.delete(id))
  const dispose = runtime.createAgentWind(ctx, rt)
  return { ...sessions.main, sessions, rt, gusts, current, fakeDocument, advance, dispose, runtime }
}

test('a new run gets one moderate opening gust; other output does not add wind', () => {
  const h = createHarness()
  const cfg = h.runtime.AGENT_WIND
  assert.equal(h.gusts.length, 0, 'mounting a resting session does not gust')
  h.session.setRunning(true)
  assert.deepEqual(h.gusts, [cfg.openingGust])
  h.advance(1200)
  h.eventSource.appendChunk({ type: 'text-delta', index: 0, text: '很长的正文'.repeat(200) })
  h.eventSource.appendChunk({ type: 'tool-call-delta', index: 1, id: 'tool', argumentsDelta: 'a'.repeat(500) })
  h.eventSource.appendChunk({ type: 'usage', usage: { inputTokens: 100, outputTokens: 200 } })
  assert.equal(h.gusts.length, 1, 'text, tools and usage never add wind')
  assert.equal(h.rt.agentLevel, 0)
  h.dispose()
})

test('reasoning length raises the wind level proportionally and caps it', () => {
  const h = createHarness()
  const cfg = h.runtime.AGENT_WIND
  assert.equal(h.runtime.reasoningChars('你好'), 2)
  assert.equal(h.runtime.reasoningChars('a😀'), 2)
  h.session.setRunning(true)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 0, text: '思'.repeat(100) })
  assert.ok(Math.abs(h.rt.agentLevel - 100 * cfg.thoughtGain) < 1e-9)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 0, text: '考'.repeat(200) })
  assert.ok(Math.abs(h.rt.agentLevel - 300 * cfg.thoughtGain) < 1e-9)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 0, text: '呀'.repeat(5000) })
  assert.ok(Math.abs(h.rt.agentLevel - cfg.thoughtMax) < 1e-9, 'reasoning wind is capped')
  assert.equal(h.gusts.length, 1, 'reasoning changes level, not another gust')
  h.eventSource.appendChunk({ type: 'text-delta', index: 1, text: 'answer'.repeat(300) })
  assert.ok(Math.abs(h.rt.agentLevel - cfg.thoughtMax) < 1e-9, 'answer text does not change reasoning wind')
  h.dispose()
})

test('block end, silence, finish and a hidden page settle the reasoning wind', () => {
  const h = createHarness()
  const cfg = h.runtime.AGENT_WIND
  h.session.setRunning(true)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 0, text: '思'.repeat(400) })
  h.eventSource.appendChunk({ type: 'block-end', index: 0, block: { type: 'reasoning', text: '思'.repeat(400) } })
  assert.equal(h.rt.agentLevel, 0, 'block-end clears reasoning wind')
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 1, text: '想'.repeat(100) })
  assert.ok(Math.abs(h.rt.agentLevel - 100 * cfg.thoughtGain) < 1e-9, 'next block starts fresh')
  h.advance(cfg.thoughtIdleMs - 1)
  assert.ok(h.rt.agentLevel > 0, 'idle timeout waits until silence')
  h.advance(1)
  assert.equal(h.rt.agentLevel, 0, 'silence clears reasoning wind')
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 2, text: '呀'.repeat(100) })
  h.eventSource.appendChunk({ type: 'finish', reason: { kind: 'stop' } })
  assert.equal(h.rt.agentLevel, 0, 'finish clears reasoning wind')
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 3, text: '呀'.repeat(100) })
  h.fakeDocument.hidden = true
  h.fakeDocument.dispatch('visibilitychange')
  assert.equal(h.rt.agentLevel, 0)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 4, text: '呀'.repeat(100) })
  assert.equal(h.rt.agentLevel, 0, 'hidden page stays quiet')
  h.fakeDocument.hidden = false
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 5, text: '新'.repeat(50) })
  assert.ok(Math.abs(h.rt.agentLevel - 50 * cfg.thoughtGain) < 1e-9, 'visible page resumes on new reasoning')
  h.dispose()
})

test('runs can reopen, inactive sessions are ignored, and only the selected session drives wind', () => {
  const h = createHarness()
  const cfg = h.runtime.AGENT_WIND
  h.session.setRunning(true)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 0, text: '思'.repeat(200) })
  h.session.setRunning(false)
  assert.equal(h.rt.agentLevel, 0)
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 1, text: '思'.repeat(200) })
  assert.equal(h.rt.agentLevel, 0, 'inactive session never drives wind')
  h.session.setRunning(true)
  assert.equal(h.gusts.length, 2, 'each new run gets an opening gust')
  h.eventSource.appendChunk({ type: 'reasoning-delta', index: 2, text: '想'.repeat(100) })
  h.current.emit({ key: 'other' })
  assert.equal(h.rt.agentLevel, 0, 'session switch clears the old wind')
  assert.equal(h.gusts.length, 2, 'switching to an already-running session does not fake a run start')
  h.sessions.main.eventSource.appendChunk({ type: 'reasoning-delta', index: 3, text: '思'.repeat(100) })
  assert.equal(h.rt.agentLevel, 0, 'old session is detached')
  assert.equal(h.sessions.main.eventSource.subs.size, 0)
  h.sessions.other.eventSource.appendChunk({ type: 'reasoning-delta', index: 0, text: '新'.repeat(50) })
  assert.ok(Math.abs(h.rt.agentLevel - 50 * cfg.thoughtGain) < 1e-9, 'selected session drives wind')
  h.dispose()
  h.current.emit({ key: 'main' })
  assert.equal(h.sessions.main.eventSource.subs.size, 0)
  assert.equal(h.sessions.other.eventSource.subs.size, 0)
  assert.equal(h.sessions.other.session.subs.size, 0)
})
