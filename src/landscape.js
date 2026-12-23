// A static panorama generated locally. Bake the lighting once, keeping the
// animation budget for the vehicle, pad and particles.
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const rand = random(71)
const grid = Float32Array.from({ length: 65536 }, rand)
const mix = (a, b, t) => a + (b - a) * t
const smooth = t => t * t * (3 - 2 * t)
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y)
  const u = smooth(x - i), v = smooth(y - j)
  const n = i + j * 253
  return mix(mix(grid[n & 65535], grid[(n + 1) & 65535], u),
    mix(grid[(n + 253) & 65535], grid[(n + 254) & 65535], u), v)
}

function planet(ctx, x, y, radius) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.36)
  ctx.scale(radius, radius)
  const halo = ctx.createRadialGradient(0, 0, 0.98, 0, 0, 1.45)
  halo.addColorStop(0, '#7bbdff44')
  halo.addColorStop(0.12, '#70a3ed17')
  halo.addColorStop(1, '#528bff00')
  ctx.fillStyle = halo
  ctx.fillRect(-1.5, -1.5, 3, 3)
  function rings(start) {
    const rng = random(81)
    for (let i = 0; i < 460; i++) {
      const r = 1.18 + i / 520
      const a = (0.2 + rng()) * (0.16 + noise(r * 23, 10) * 0.7)
      ctx.lineWidth = 0.004
      ctx.strokeStyle = `rgba(165,198,229,${a * (r < 1.38 || r > 1.97 ? 0.18 : r > 1.72 && r < 1.77 ? 0.03 : 0.66)})`
      ctx.beginPath()
      ctx.ellipse(0, 0, r, r * 0.16, 0, start, start + Math.PI)
      ctx.stroke()
    }
  }
  rings(Math.PI)
  const disc = document.createElement('canvas')
  disc.width = disc.height = 600
  const c = disc.getContext('2d')
  const pixels = c.createImageData(600, 600)
  for (let i = 0; i < 360000; i++) {
    const u = (i % 600) / 300 - 1, v = Math.floor(i / 600) / 300 - 1
    const d = 1 - u * u - v * v
    if (d < 0) continue
    const z = Math.sqrt(d)
    const lat = v - z * 0.16 + 0.02 * noise(u * 7, v * 11) + 0.007 * noise(u * 29, v * 59)
    const bands = 0.42 + noise(lat * 12, 1) * 0.27 + noise(lat * 47, 21) * 0.19 + noise(lat * 194, 10) * 0.12
    const light = Math.pow(Math.max(0, -u * 0.87 - v * 0.38 - z * 0.23), 0.65)
    const rim = Math.exp(-z * 9) * (0.17 + light)
    const l = bands * light
    pixels.data.set([12 + l * 147 + rim * 85, 29 + l * 185 + rim * 133, 57 + l * 213 + rim * 158, 255], i * 4)
  }
  c.putImageData(pixels, 0, 0)
  ctx.drawImage(disc, -1, -1, 2, 2)
  rings(0)
  ctx.restore()
}

// Project rows of a ridged height field from back to front. A running
// horizon along each row casts long shadows from the low sun on the right.
function ridge(ctx, w, h, base, height, seed, shade, sun, profile, depth) {
  const top = Math.floor((base - height * 3.2) * h)
  const frame = ctx.getImageData(0, top, w, h - top)
  const data = frame.data
  const rows = 220
  const prev = new Float32Array(w)
  const line = new Float32Array(w)
  const scale = h / 1080
  const envelope = Float32Array.from({ length: w }, (_, i) => profile(i / w))
  for (let j = 0; j < rows; j++) {
    const z = j / rows
    const slope = Math.pow(1 - z, 1.4)
    for (let i = 0; i < w; i++) {
      let x = (i / scale + j * 0.47) / 235, y = j / 130 + seed
      x += 0.33 * noise(x * 2.5, y * 3)
      let sum = 0, amplitude = 0.68
      for (let k = 0; k < 8; k++) {
        const r = 1 - Math.abs(noise(x, y) * 2 - 1)
        sum += amplitude * r * r
        amplitude *= 0.517
        x = x * 2.09 + 1.77
        y *= 2.12
      }
      line[i] = h * (base + depth * z - height * (0.22 + sum) * envelope[i] * slope)
    }
    let shadow = Infinity
    for (let i = w - 1; i >= 0; i--) {
      const sy = line[i]
      const dy = (sy - prev[i]) / scale
      const dx = (line[Math.min(i + 1, w - 1)] - line[Math.max(i - 1, 0)]) / 2
      shadow = Math.min(shadow + 0.47, sy)
      const lum = Math.min(1, Math.max(0, (dx + 0.25 + 0.07 * dy) / Math.sqrt(1 + dx * dx + dy * dy * 0.13)))
      const intensity = (sy > shadow + 0.8 ? 0.09 : 0.98) * lum * (0.77 + rand() * 0.33)
      const light = intensity + (rand() - 0.5) * 0.055 + Math.min(0.12, 0.027 * Math.abs(dy))
      const bottom = Math.min(h - top, Math.floor(sy) - top + (j === rows - 1 ? h : 1))
      for (let py = Math.max(0, Math.floor(j ? Math.min(sy, prev[i]) : sy) - top); py < bottom; py++) {
        const idx = (py * w + i) * 4
        for (let k = 0; k < 3; k++) data[idx + k] = shade[k] + sun[k] * light
      }
      prev[i] = sy
    }
  }
  ctx.putImageData(frame, 0, top)
}

function ground(ctx,w,h,horizon) {
  const start = Math.floor(h*horizon)
  const layer = ctx.createImageData(w,h-start)
  const rng = random(322)
  for (let y = start; y < h; y++) {
    const distance = (y-start)/h
    const zoom = 0.045/(distance+0.033)
    const z = zoom * 15
    for (let i = 0; i < w; i++) {
      const x = (i-w*0.5) / h * 65 * zoom
      const low = noise(x*0.48,z*0.48)
      const middle = noise(x*2,z*2)
      const fine = noise(x*7,z*7)
      const rough = Math.abs(noise(x+low,z)-0.5)
      const t = (low*0.56 + middle*0.32 + fine*0.22 + 0.6*(rng()-0.5)) * (0.62+rough)
      const a = Math.max(0,0.96-distance*4.8)
      const k = (i+(y-start)*w)*4
      layer.data[k] = 7 + 10*a + 38*t
      layer.data[k+1] = 11 + 17*a + 45*t
      layer.data[k+2] = 19 + 23*a + 54*t
      layer.data[k+3] = 255
    }
  }
  ctx.putImageData(layer,0,start)
}

export function drawLandscape(canvas) {
  const ratio = innerWidth / innerHeight
  const w = canvas.width = Math.round(Math.min(2560, 1152 * ratio))
  const h = canvas.height = Math.round(w / ratio)
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  const gradient = (colors) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    colors.forEach(([pos, col]) => g.addColorStop(pos, col))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  gradient([[0, '#030711'], [0.22, '#071326'], [0.42, '#122c50'], [0.56, '#345e89'], [0.69, '#84b4cc']])
  const rng = random(19)
  for (let i = 0; i < w * h / 720; i++) {
    const x = rng() * w, y = rng() * h * 0.63, size = (0.25 + rng() ** 7 * 1.45) * h / 1080
    ctx.globalAlpha = (0.27 + rng() * 0.73) * Math.min(1, (0.61 - y / h) * 4)
    ctx.fillStyle = i % 7 ? '#d9eaff' : '#ffdcbd'
    ctx.beginPath()
    ctx.arc(x, y, size, 0, 7)
    ctx.fill()
    if (size > 1.3 && i % 4 === 0) {
      const glow = ctx.createRadialGradient(x,y,0,x,y,size * 5)
      glow.addColorStop(0, '#9cd8ff81')
      glow.addColorStop(1, '#68bcff00')
      ctx.fillStyle = glow
      ctx.fillRect(x-size*5, y-size*5, size*10, size*10)
    }
  }
  ctx.globalAlpha = 1
  planet(ctx, w * 0.738, h * 0.296, Math.min(w * 0.115, h * 0.126))
  gradient([[0.23,'#2352a000'], [0.5,'#548dc850'], [0.626,'#a0c7e0d9']])
  ridge(ctx,w,h,0.609,0.106,13,[80,116,154],[123,123,117], x => 0.6 + 0.4 * Math.cos(16*x),0.1)
  gradient([[0.51,'#82a3db00'], [0.63,'#b7def9ab']])
  ridge(ctx,w,h,0.667,0.156,33,[42,65,97],[147,151,157], x => 0.51 + 0.73 * Math.sin(6*x-0.19)**2,0.12)
  gradient([[0.56,'#7195bf00'],[0.72,'#85afdc99']])
  ridge(ctx,w,h,0.738,0.18,8,[20,34,55],[113,128,157], x => 0.27 + 3.3 * (x - 0.54)**2,0.09)
  const base = ratio < 1.15 ? 0.683 : 0.739
  gradient([[base-0.17,'#7ab8f300'],[base,'#85b8ee4a']])
  ridge(ctx,w,h,base,0.071,34,[13,22,35],[73,88,113], x => 0.28 + 3.8 * (x-0.58)**2,0.007)
  ground(ctx,w,h,base+0.006)
  ridge(ctx,w,h,0.99,0.095,1,[7,12,22],[63,73,98], x => 0.28 + 8 * (x-0.53)**2,0.09)
}
