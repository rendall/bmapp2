import { test } from 'node:test'
import assert from 'node:assert/strict'
import { editions, revision } from '../src/lib/editions.ts'

const base = { year: 2026, url: '/data/2026.json', bytes: 42, sha: 'a'.repeat(64), version: '1.0' }

test('a guide advances numerically, with a pinned digest for each published version', () => {
  const local = { ...base, version: '1.9' }
  const next = { ...base, sha: 'b'.repeat(64), version: '1.10' }
  assert.deepEqual(editions([local], [next])[0].sha, next.sha)
  for (const version of ['1.8', '1.9', '-2', '2', '02.0', '2.1.1', '2.0-beta', null])
    assert.equal(editions([local], [{ ...next, version }])[0].sha, local.sha)
  assert.equal(revision(local, next, true), 'manual')
  assert.equal(revision(next, local, true), undefined)
})

test('old downloads, skipped majors and historical revisions have distinct notice rules', () => {
  const latest = { ...base, version: '2.3', sha: 'c'.repeat(64) }
  assert.equal(revision({ sha: base.sha }, base, true), undefined)
  assert.equal(revision({ sha: 'other' }, base, true), 'manual')
  assert.equal(revision({ sha: base.sha }, latest, true), 'major')
  assert.equal(revision(base, latest, true, '2.0'), 'manual')
  assert.equal(revision(base, { ...latest, version: '3.0' }, true, '2.0'), 'major')
  assert.equal(revision(base, latest, false, '2.0'), 'historical')
  assert.equal(revision(base, latest, false, '2.3'), 'manual')
})
