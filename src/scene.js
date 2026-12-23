import * as THREE from 'three'
import { drawLandscape } from './landscape.js'
import { glow, makeBooster, makePad } from './models.js'

export function makeScene(canvas, background, marker) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,1,2400)
  const pitch = 0.21
  camera.rotation.x = -pitch
  const pad = makePad()
  const baseShadow = glow(pad,0x000000,0,-10,2,1)
  baseShadow.material.blending = THREE.NormalBlending
  baseShadow.material.opacity = 0.96
  baseShadow.scale.set(240,52,1)
  const vehicle = new THREE.Group()
  const body = makeBooster()
  body.position.y = -39
  vehicle.add(body)
  scene.add(pad, vehicle)
  scene.add(new THREE.HemisphereLight(0xe0eeff,0x7b86ac,1.75))
  const key = new THREE.DirectionalLight(0xfff3dc, 3.5)
  key.position.set(7,5,4)
  const rim = new THREE.DirectionalLight(0xa0d7ff,3)
  rim.position.set(-5,3,-2)
  scene.add(key,rim)

  const fire = new THREE.Group()
  fire.position.y = -35
  vehicle.add(fire)
  const tail = glow(fire,0xff6314,0,-13,0,1)
  const core = glow(fire,0xffd583,0,-6,0,1)
  const jet = glow(fire,0xdbfaff,0,-2,0,1)
  const flare = glow(fire,0x70bcff,0,0,1,19,0.65)
  const flash = glow(scene,0xff8c3b,0,0,0,1)
  const sparks = Array.from({ length: 115 }, (_, i) => ({
    obj: glow(scene,[0xff5410,0xffc64e,0xff5a22,0xffecae][i % 4],0,0,0,1),
    vx: (Math.random()-0.5)*150, vy: 12+Math.random()*125,
    duration: 0.55+Math.random()*1.5, size: 3+Math.random()**3*42,
  }))
  const dust = Array.from({ length: 32 }, (_,i) => ({
    obj: glow(scene,0xa5c5d6,0,0,0,1), phase: Math.random(), sign: i%2 ? 1 : -1,
  }))
  const shadow = glow(scene, 0x000000, 0,0,0,1)
  shadow.material.blending = THREE.NormalBlending
  let desktop, ratio, scale, height, target, xScale, previous
  function resize() {
    ratio = innerWidth / innerHeight
    desktop = ratio >= 1.15
    scale = desktop ? 1 : Math.max(0.64, Math.min(0.88, ratio))
    height = 360
    target = desktop ? 0.619 : 0.647
    xScale = Math.min(1.51, ratio * (desktop ? 1.02 : 0.75))
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    drawLandscape(background)
    previous = null
  }
  resize()
  let resizeTimer
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(resize,100)
  })
  function render(s, time, after) {
    const crash = s.result === 'crashed'
    const ready = s.t === 0
    if (previous?.s === s && (previous.time === time || previous.after > 2.1)) return
    previous = {s,time,after}
    const x = s.x * xScale
    const zoom = 1 + Math.max(0, 1 - Math.max(Math.abs(s.x), s.y) / 98) * 0.43
    const padY = desktop ? 0.762 : 0.694
    const view = Math.max(height / zoom, (s.y + 90) * 1.56, Math.abs(x) / (ratio * 0.32))
    const width = view * ratio
    const padX = target - (zoom-1)*0.21 - Math.min(0.24,Math.max(0,s.x)/180)
    const toward = (padY - 0.5) * view
    const shake = crash ? Math.max(0,1-after*1.7) * 5 : 0
    camera.position.set((0.5-padX) * width + shake*(Math.random()-0.5),
      toward * Math.cos(pitch) + 800 * Math.sin(pitch) + shake*(Math.random()-0.5),
      800 * Math.cos(pitch) - toward * Math.sin(pitch))
    Object.assign(camera,{ left: -width/2, right: width/2, top: view/2, bottom: -view/2 })
    camera.updateProjectionMatrix()
    pad.scale.setScalar(scale)
    const bob = ready ? Math.sin(time * 1.4) * 0.65 : 0
    vehicle.scale.setScalar(scale)
    vehicle.position.set(x,s.y + 39 * scale + bob,0)
    vehicle.rotation.z = -s.angle
    vehicle.visible = !crash
    const power = ready ? 0.22 : s.throttle
    fire.visible = power > 0
    const size = (0.33 + power * 1.24) * (0.91 + 0.09*Math.sin(time * 71))
    tail.scale.set(13,62*size,1)
    tail.position.y = -13*size
    core.scale.set(8.4,35*size,1)
    core.position.y = -8*size
    jet.scale.set(8.5,18*size,1)
    jet.position.y = -3*size
    flare.material.opacity = 0.45+power*0.39
    for (const plume of [tail,core,jet]) plume.material.rotation = -s.angle
    shadow.scale.set(48,9,1)
    shadow.position.set(x,0.7,1)
    shadow.material.opacity = crash ? 0 : 0.61 * Math.max(0,1-s.y/50)
    marker.hidden = s.y < 35 || Math.abs(s.x) < 22 || view > 590
    marker.style.left = padX * 100 + '%'
    marker.style.bottom = (1-padY+scale * 19/view)*100 + '%'
    for (const p of dust) {
      const life = (time * 1.3 + p.phase) % 1
      p.obj.visible = s.y < 25 && !crash && after < 0.7
      if (!p.obj.visible) continue
      p.obj.position.set(x + p.sign * (5 + life * 62),life * 7,12)
      p.obj.scale.set(22+life*30,10+life*16,1)
      p.obj.material.opacity = (s.result ? 0.28 * (1-after/0.7) : power) * (1-s.y/25)*(1-life)
    }
    flash.visible = crash && after < 0.85
    flash.position.set(x,19,13)
    flash.scale.setScalar(185+after*95)
    flash.material.opacity = Math.max(0,1-after/0.85)**2*2.2
    for (const p of sparks) {
      p.obj.visible = crash && after < p.duration
      if (!p.obj.visible) continue
      const life = after / p.duration
      p.obj.position.set(x + p.vx*(after+0.12),Math.max(0,3 + p.vy*(after+0.25) - 63 * after**2),15)
      const diameter = p.size * (1-life)**0.6
      p.obj.scale.set(diameter,diameter < 8 ? diameter*3 : diameter,1)
      p.obj.material.rotation = -Math.atan2(p.vx,p.vy-126*after)
      p.obj.material.opacity = 1-life*life
    }
    renderer.render(scene,camera)
  }
  return render
}
