import assert from 'node:assert/strict'
import { test } from 'node:test'
import { antipode, distance } from './geo.ts'
import { hauteur, seLeve, soleil } from './soleil.ts'

test('le Soleil est au bon endroit aux solstices et aux équinoxes', () => {
  assert.ok(Math.abs(soleil(new Date('2026-06-21T08:24Z')).lat - 23.44) < 0.05)
  assert.ok(Math.abs(soleil(new Date('2026-12-21T20:50Z')).lat + 23.44) < 0.05)
  assert.ok(Math.abs(soleil(new Date('2026-03-20T14:46Z')).lat) < 0.05)
  assert.ok(Math.abs(soleil(new Date('2026-04-15T12:00Z')).lng) < 0.3) // équation du temps presque nulle
})
test('il fait jour à midi, nuit à minuit, et le Soleil monte le matin', () => {
  assert.ok(hauteur(new Date('2026-06-21T12:00Z'), [0, 48]) > 60)
  assert.ok(hauteur(new Date('2026-06-21T00:00Z'), [0, 48]) < 0)
  assert.equal(seLeve(new Date('2026-06-21T06:00Z'), [0, 48]), true)
  assert.equal(seLeve(new Date('2026-06-21T18:00Z'), [0, 48]), false)
})
test('distance et point opposé', () => {
  assert.ok(Math.abs(distance([2.352, 48.857], [139.692, 35.69]) - 9712) < 20)
  assert.deepEqual(antipode([-73, 45]), [107, -45])
  assert.ok(Math.abs(distance([10, 20], antipode([10, 20])) - 20015) < 5)
})
