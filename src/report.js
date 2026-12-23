import { capacity, DEG, failure } from './physics.js'

export function sample(s) {
  return { time: s.t, altitude: s.y, speed: Math.hypot(s.vx, s.vy) }
}

function graph(points, key, title, units, color) {
  const max = Math.ceil(Math.max(1,...points.map(p => p[key])) / 5) * 5
  const duration = Math.max(0.01, points.at(-1).time)
  const line = points.map(p =>
    (38 + p.time / duration * 400).toFixed(2) + ',' + (128 - 90 * p[key] / max).toFixed(2)).join(' ')
  return `<svg viewBox="0 0 452 156" role="img" aria-label="${title} over time">
    <text x="0" y="15" fill="${color}">${title} (${units})</text>
    <path d="M38 38H438 M38 83H438 M38 128H438" stroke="#2a3a53" fill="none" stroke-width="1"/>
    <g fill="#adbed0" text-anchor="end"><text x="31" y="42">${max}</text><text x="31" y="132">0</text>
      <text x="438" y="148">${duration.toFixed(2)} s</text></g>
    <polygon points="38,128 ${line} 438,128" fill="${color}" opacity=".08"/>
    <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2.4"/>
  </svg>`
}

export function showReport(s, points) {
  document.querySelector('#summary').textContent = s.result
    ? (failure(s) || 'Successful landing') + ' · ' + s.t.toFixed(2) + ' s'
    : s.t ? 'Current flight · ' + s.t.toFixed(2) + ' s' : 'Start a flight to record your altitude and speed.'
  document.querySelector('#plot').innerHTML = points.length > 1 ?
    graph(points,'altitude','Altitude','m','#64ffda') + graph(points,'speed','Total speed','m/s','#ffae76') : ''
  const stats = [
    ['Distance from center', Math.abs(s.x).toFixed(1) + ' m'],
    ['Vertical speed', s.vy.toFixed(1) + ' m/s'],
    ['Horizontal speed', s.vx.toFixed(1) + ' m/s'],
    ['Tilt', (s.angle / DEG).toFixed(1) + '°'],
    ['Fuel left', Math.round(s.fuel / capacity * 100) + '%'],
  ]
  document.querySelector('#stats').innerHTML = stats.map(([key,value]) =>
    `<div class="row"><span>${key}</span><b>${value}</b></div>`).join('')
}
