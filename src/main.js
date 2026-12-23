import './style.css'
import {
  createIcons, createElement, VolumeX, Volume2, Pause, Play, RotateCcw, CircleHelp, Mountain,
  ArrowDown, ArrowUp, ArrowLeft, ArrowRight, MoveHorizontal, RotateCw, Fuel, Wind,
  ChevronDown, ScanLine, ChartNoAxesCombined, X,
} from 'lucide'
import { newFlight, step, failure, STEP, DEG, capacity, limits } from './physics.js'
import { makeScene } from './scene.js'
import { sample, showReport } from './report.js'
import { soundLevel, soundOn } from './sound.js'

createIcons({ icons: {
  VolumeX, Pause, Play, RotateCcw, CircleHelp, Mountain, ArrowDown, MoveHorizontal,
  RotateCw, Fuel, Wind, ArrowRight, ChevronDown, ArrowUp, ArrowLeft, ScanLine, ChartNoAxesCombined, X,
} })
const $ = id => document.getElementById(id)
const render = makeScene($('world'), $('sky'), $('marker'))
const input = new Set()
const arrows = [...document.querySelectorAll('[data-key]')]
let s, mode, auto, samples, lastFlight, tick, remainder, elapsed, after
let muted = true
let resumeAfterDialog = false
let prevTime = performance.now()

function reset() {
  release()
  s = newFlight()
  samples = [sample(s)]
  tick = remainder = after = elapsed = 0
  auto = false
  mode = 'ready'
  $('result').hidden = true
  updateControls()
  updateNumbers()
}

function primary() {
  if (s.result) return reset()
  setMode(mode === 'running' ? 'paused' : 'running')
}
function setMode(next) {
  release()
  mode = next
  prevTime = performance.now()
  updateControls()
}
function toggleAuto() {
  if (s.result) reset()
  auto = !auto
  setMode('running')
}
function updateControls() {
  const playing = mode === 'running'
  const paused = mode === 'paused'
  const label = s.result ? 'Try again' : playing ? 'Pause flight' : paused ? 'Resume' : 'Start flight'
  $('start').replaceChildren(createElement(s.result ? RotateCcw : playing ? Pause : Play), label)
  $('start').toggleAttribute('data-play', !playing && !s.result)
  $('offset').hidden = mode === 'ready' || Boolean(s.result)
  $('pause').disabled = !(playing || paused)
  $('pause').replaceChildren(createElement(paused ? Play : Pause))
  $('pause').title = paused ? 'Resume flight (P)' : 'Pause flight (P)'
  $('pause').setAttribute('aria-label', paused ? 'Resume flight' : 'Pause flight')
  $('status').textContent = playing ? (auto ? 'Autopilot' : 'Manual') : s.result || mode
  $('status').classList.toggle('warn', s.result === 'crashed')
  $('auto').setAttribute('aria-pressed', auto && !s.result)
  $('auto').title = auto && !s.result ? 'Switch to manual (F)' : 'Fly automatically (F)'
}
function updateNumbers() {
  const fixed = value => (Math.abs(value) < 0.05 ? 0 : value).toFixed(1).replace('-', '−')
  const pad = value => String(Math.floor(value)).padStart(2,'0')
  $('timer').textContent = pad(s.t/60) + ':' + pad(s.t%60) + '.' + pad(s.t*100%100)
  $('alt').textContent = fixed(s.y)
  $('vertical').textContent = fixed(s.vy)
  $('verticalLabel').firstElementChild.style.transform = s.vy > 0 ? 'scaleY(-1)' : ''
  $('distance').textContent = fixed(Math.abs(s.x))
  $('bearing').firstElementChild.style.transform = s.x > 0 ? 'scaleX(-1)' : ''
  $('offset').classList.toggle('aligned', Math.abs(s.x) <= limits.radius)
  for (const [id, safe] of [['vertical',limits.vertical],['horizontal',limits.horizontal],['tilt',limits.tilt]]) {
    const value = id === 'vertical' ? s.vy : id === 'horizontal' ? s.vx : s.angle / DEG
    $(id).classList.toggle('warn', s.y < 10 && Math.abs(value) > safe)
  }
  $('horizontal').textContent = fixed(s.vx)
  $('tilt').textContent = fixed(s.angle / DEG)
  $('velocity').textContent = fixed(Math.abs(s.wind))
  $('direction').firstElementChild.style.transform = s.wind < 0 ? 'scaleX(-1)' : ''
  const fuel = Math.round(s.fuel/capacity*100)
  $('fuel').textContent = fuel
  $('level').style.width = fuel + '%'
  $('level').style.backgroundColor = fuel < 20 ? '#ff9260' : ''
}
function finish() {
  samples.push(sample(s))
  lastFlight = { state: s, samples }
  setMode('finished')
  $('outcome').textContent = s.result === 'landed' ? 'Touchdown' : 'Crashed'
  $('outcome').classList.toggle('warn', s.result === 'crashed')
  $('reason').textContent = (failure(s) || 'Safe landing') + ' · ' + Math.abs(s.vy).toFixed(1) + ' m/s vertical'
}

function openPanel(report) {
  resumeAfterDialog = mode === 'running'
  if (resumeAfterDialog) setMode('paused')
  $('instructions').hidden = report
  $('report').hidden = !report
  const previous = mode === 'ready' && lastFlight
  $('heading').textContent = !report ? 'How to land' : previous ? 'Last flight' : 'Flight data'
  if (report) showReport(previous ? previous.state : s, previous ? previous.samples : samples)
  $('panel').showModal()
}
$('panel').onclose = () => {
  if (resumeAfterDialog && !document.hidden) setMode('running')
}
$('close').onclick = () => $('panel').close()
$('help').onclick = () => openPanel(false)
$('data').onclick = () => openPanel(true)
$('start').onclick = primary
$('pause').onclick = primary
$('auto').onclick = toggleAuto
$('reset').onclick = reset
$('sound').onclick = () => {
  muted = !muted
  if (!muted) soundOn()
  $('sound').replaceChildren(createElement(muted ? VolumeX : Volume2))
  $('sound').setAttribute('aria-pressed', !muted)
  $('sound').title = muted ? 'Enable sound' : 'Mute sound'
  $('sound').setAttribute('aria-label', $('sound').title)
}

const alias = { KeyW:'ArrowUp', Space:'ArrowUp', KeyA:'ArrowLeft', KeyD:'ArrowRight' }
// Leave Space available for thrust after a mouse click, while keeping
// keyboard-activated buttons accessible with Tab and Space.
document.addEventListener('click', e => {
  if (e.detail && e.target.closest('button')) e.target.closest('button').blur()
})
function release() {
  input.clear()
  arrows.forEach(b => b.classList.remove('active'))
}
function control(code, down) {
  const key = alias[code] || code
  const button = arrows.find(b => b.dataset.key === key)
  if (!button) return
  if (down && mode === 'ready') setMode('running')
  if (mode !== 'running') return
  if (down && auto) toggleAuto()
  if (down) input.add(key)
  else input.delete(key)
  button.classList.toggle('active', down)
}
window.addEventListener('keydown', e => {
  if ($('panel').open || e.metaKey || e.altKey || e.ctrlKey) return
  if (e.code === 'Space' && e.target.matches('button:focus-visible')) return
  if (alias[e.code] || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyR') reset()
  else if (e.code === 'KeyP' && !$('pause').disabled) primary()
  else if (e.code === 'KeyF') toggleAuto()
  else control(e.code,true)
})
window.addEventListener('keyup', e => control(e.code,false))
for (const button of arrows) {
  button.onpointerdown = e => {
    button.setPointerCapture(e.pointerId)
    control(button.dataset.key,true)
  }
  button.onlostpointercapture = () => control(button.dataset.key,false)
}
window.addEventListener('blur', () => {
  release()
  if (mode === 'running') setMode('paused')
  soundLevel(0,0)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'running') setMode('paused')
})

function frame(now) {
  const delta = Math.max(0, Math.min((now-prevTime)/1000,0.25))
  prevTime = now
  if (mode !== 'paused') elapsed += delta
  if (mode === 'running') {
    remainder += delta
    const steer = Number(input.has('ArrowRight')) - Number(input.has('ArrowLeft'))
    while (remainder >= STEP && !s.result) {
      step(s,{ steer, burn: input.has('ArrowUp'), auto })
      remainder -= STEP
      if (++tick % 12 === 0 && !s.result) samples.push(sample(s))
    }
    if (s.result) finish()
    updateNumbers()
  } else if (s.result) {
    after += delta
    if (after > (s.result === 'crashed' ? 0.86 : 0.28)) $('result').hidden = false
  }
  const blast = s.result === 'crashed' ? Math.max(0,1-after)**3 : 0
  soundLevel(!muted && mode === 'running' ? s.throttle : 0, muted ? 0 : blast)
  render(s,elapsed,after)
  requestAnimationFrame(frame)
}
reset()
requestAnimationFrame(frame)
