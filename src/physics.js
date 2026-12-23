// The simulation is independent of the renderer. Metres, seconds, kg, radians.
export const STEP = 1 / 120
export const DEG = Math.PI / 180
export const limits = { radius: 13, vertical: 3, horizontal: 2, tilt: 8 }
export const capacity = 600
const gravity = 4.2
const dryMass = 1400
const thrust = 30000
const fuelRate = 48
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export function newFlight(seed = Math.random()) {
  return {
    t: 0, x: -84, y: 120, vx: 6.5, vy: -18, angle: 15 * DEG, spin: 0,
    fuel: capacity, throttle: 0, result: null, seed, wind: windAt(seed, 0),
  }
}

function windAt(seed, t) {
  const phase = seed * 2 * Math.PI
  return (seed - 0.5) * 12 + 2.2 * Math.sin(1.2 * t + phase) + Math.sin(2.5 * t - phase)
}

// Demand a vertical acceleration and a tilt, then account for the lost
// vertical component when the engine is pointed sideways.
function guidance(s, maxAcceleration, drag) {
  // Reserve altitude while there is still lateral distance or speed to shed.
  // A late handoff can even call for a short climb to finish braking.
  const reserve = Math.max(0, 0.26 * Math.abs(s.x) + s.vx ** 2 / 11 - 1.5)
  const clearance = s.y - reserve
  const targetVy = clearance < 0 ? Math.min(4, -clearance)
    : -Math.min(17, Math.sqrt(0.95 ** 2 + 3.2 * clearance))
  const up = clamp(gravity + 2.6 * (targetVy - s.vy), 1.5, maxAcceleration)
  const targetVx = -Math.sign(s.x) * Math.min(12, Math.abs(s.x) * 0.65, Math.sqrt(3.3 * Math.abs(s.x)))
  const side = 1.25 * (targetVx - s.vx) - drag
  const bankLimit = Math.min(32, 2 + s.y * 4) * DEG
  const targetAngle = clamp(Math.atan2(side, up), -bankLimit, bankLimit)
  return {
    spin: clamp((targetAngle - s.angle) * 5, -1.3, 1.3),
    throttle: clamp(up / (maxAcceleration * Math.max(0.5, Math.cos(s.angle))), 0, 1),
  }
}

export function failure(s) {
  if (Math.abs(s.x) > limits.radius) return 'Missed the pad'
  if (Math.abs(s.vy) > limits.vertical) return 'Vertical speed too high'
  if (Math.abs(s.vx) > limits.horizontal) return 'Horizontal speed too high'
  if (Math.abs(s.angle) > limits.tilt * DEG) return 'Too much tilt'
  return null
}

export function step(s, input) {
  if (s.result) return
  s.wind = windAt(s.seed, s.t)
  const drag = 0.055 * (s.wind - s.vx)
  const maxAcceleration = thrust / (dryMass + s.fuel)
  const command = input.auto ? guidance(s, maxAcceleration, drag) :
    { spin: input.steer * 1.05, throttle: input.burn ? 1 : 0 }
  // Rate-damped attitude jets allow steering with the main engine off.
  s.spin += (command.spin - s.spin) * 11 * STEP
  s.angle = clamp(s.angle + s.spin * STEP, -85 * DEG, 85 * DEG)
  s.throttle = Math.min(command.throttle, s.fuel / (fuelRate * STEP))
  s.fuel = Math.max(0, s.fuel - fuelRate * s.throttle * STEP)
  const acceleration = s.throttle * maxAcceleration
  s.vx += (acceleration * Math.sin(s.angle) + drag) * STEP
  s.vy += (acceleration * Math.cos(s.angle) - gravity) * STEP
  s.x += s.vx * STEP
  s.y += s.vy * STEP
  s.t += STEP
  if (s.y <= 0) {
    s.y = 0
    s.throttle = 0
    s.result = failure(s) ? 'crashed' : 'landed'
  }
}


