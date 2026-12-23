import test from 'node:test'
import assert from 'node:assert/strict'
import { newFlight, step, capacity, DEG, failure, STEP } from '../src/physics.js'

function fly(seed, pilot) {
  const state = newFlight(seed)
  for (let i = 0; i < 90 / STEP && !state.result; i++) step(state, pilot(state))
  return state
}
const idle = { steer: 0, burn: false }
test('automatic approach lands across 101 wind profiles', () => {
  for (let i = 0; i <= 100; i++) {
    const state = fly(i / 100, () => ({ auto: true }))
    assert.equal(state.result, 'landed', JSON.stringify(state))
    assert.ok(state.fuel > 0 && state.fuel < capacity)
  }
})
test('autopilot can recover from 2.5 seconds of free fall in changing wind', () => {
  for (let i = 0; i <= 100; i++) {
    const s = fly(i / 100, s => s.t >= 2.5 ? { auto: true } : idle)
    assert.equal(s.result, 'landed', JSON.stringify(s))
  }
})
test('manual free fall crashes and freezes the impact readings', () => {
  const s = fly(0.5, () => idle)
  assert.equal(s.result, 'crashed')
  assert.equal(s.fuel, capacity)
  const impact = { ...s }
  step(s, { auto: true })
  assert.deepEqual(s, impact)
})
test('thrust depletes fuel, then gravity takes over', () => {
  const s = newFlight(0.2)
  const full = { steer: 0, burn: true }
  for (let i = 0; i < 13 / STEP; i++) step(s, full)
  assert.equal(s.fuel, 0)
  const before = s.vy
  step(s, full)
  assert.ok(s.vy < before)
})
test('touchdown checks position, both speeds and tilt separately', () => {
  const safe = { x: 13, vx: -2, vy: -3, angle: 8 * DEG }
  assert.equal(failure(safe), null)
  for (const bad of [{ x: -14 }, { vx: 2.1 }, { vy: -4 }, { angle: -9 * DEG }]) {
    assert.ok(failure({ ...safe, ...bad }))
  }
})
