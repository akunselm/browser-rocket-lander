import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const tau = Math.PI * 2
const metal = (color, metalness = 0.36) => new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.62 })
const lit = color => new THREE.MeshBasicMaterial({ color })
const carbon = metal(0x161c26), steel = metal(0x505968), silver = metal(0xb9c8d2)
const white = metal(0xf4f5f5, 0.18), orange = metal(0xff5611, 0.1)
const mint = lit(0x66ffda), beacon = lit(0xff713d), whiteLight = lit(0xf2ffff)

function part(parent, geo, mat, x, y, z) {
  const obj = new THREE.Mesh(geo, mat)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function cylinder(parent, mat, r, y, h, top = r, count = 48) {
  return part(parent, new THREE.CylinderGeometry(top, r, h, count), mat, 0, y, 0)
}
function box(parent, mat, x, y, z, w, h, d) {
  return part(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z)
}
function strut(parent, mat, start, end, width) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end)
  const obj = cylinder(parent, mat, width, 0, a.distanceTo(b), width, 8)
  obj.position.lerpVectors(a, b, 0.5)
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), b.sub(a).normalize())
}

// Bake the fixed parts by material to keep the draw call count low.
function batch(group) {
  const materials = new Map()
  group.updateMatrixWorld()
  group.traverse(m => {
    if (!m.isMesh) return
    if (!materials.has(m.material)) materials.set(m.material, [])
    materials.get(m.material).push(m.geometry.applyMatrix4(m.matrixWorld))
  })
  group.clear()
  for (const [mat, geos] of materials) {
    part(group, mergeGeometries(geos), mat, 0, 0, 0)
    geos.forEach(g => g.dispose())
  }
}

const gradient = document.createElement('canvas')
gradient.width = gradient.height = 128
const ctx = gradient.getContext('2d')
const g = ctx.createRadialGradient(64,64,0,64,64,64)
for (const [p,a] of [[0,1],[0.1,0.82],[0.24,0.45],[0.5,0.12],[1,0]]) g.addColorStop(p, `rgba(255,255,255,${a})`)
ctx.fillStyle = g
ctx.fillRect(0,0,128,128)
const halo = new THREE.CanvasTexture(gradient)
export function glow(parent, color, x, y, z, size, opacity = 1) {
  const obj = new THREE.Sprite(new THREE.SpriteMaterial({
    map: halo, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending,
  }))
  obj.position.set(x,y,z)
  obj.scale.setScalar(size)
  parent.add(obj)
  return obj
}

// Model contract: Y-up, landing feet at y=0, engine at y=4, height 78.
export function makeBooster() {
  const body = new THREE.Group()
  cylinder(body, white, 5.25, 43, 54)
  cylinder(body, white, 5.25, 72, 5, 4.45)
  cylinder(body, carbon, 4.55, 75, 1.6, 4.4)
  cylinder(body, white, 4.38, 76.4, 1.2, 3.25)
  cylinder(body, steel, 3.3, 77.25, 0.5)
  cylinder(body, orange, 5.32, 65.2, 4.6)
  cylinder(body, carbon, 5.32, 60.5, 3.4)
  for (const y of [21.8,26,28,37,53,58.6,62.8,68,70]) cylinder(body, silver, 5.28, y, 0.24)
  cylinder(body, carbon, 5.35, 16, 10.5)
  cylinder(body, orange, 5.38, 22.4, 2.6)
  cylinder(body, steel, 5.4, 10.4, 1.5, 5.35)
  cylinder(body, carbon, 4.35, 9.1, 1.5)
  cylinder(body, steel, 3.3, 6.3, 4.3, 1.94)
  cylinder(body, carbon, 3.58, 4.2, 0.8)
  cylinder(body, beacon, 3.1, 3.8, 0.36)
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Group()
    leg.rotation.y = i * Math.PI / 2 + 0.38
    body.add(leg)
    box(leg, silver, 5.18, 41, 0, 0.56, 37, 0.59)
    box(leg, carbon, 5.5, 59.5, 0, 1.5, 6.4, 2.3)
    box(leg, steel, 6.52, 60, 0, 0.7, 5.1, 2.9)
    box(leg, carbon, 5.3, 26, 0, 1.3, 4.3, 2.25)
    strut(leg, carbon, [4.85,27,0], [13,1,0], 0.89)
    strut(leg, white, [5,26,0], [10.2,10,0], 0.96)
    strut(leg, carbon, [4,13,2], [13,1,0], 0.51)
    strut(leg, silver, [4,13,-2], [13,1,0], 0.45)
    box(leg, carbon, 13, 0.6, 0, 4, 1, 2.5)
  }
  const logo = document.createElement('canvas')
  logo.width = 256
  logo.height = 1024
  const c = logo.getContext('2d')
  c.fillStyle = '#172337'
  c.beginPath()
  c.moveTo(15,50)
  c.lineTo(112,240)
  c.lineTo(231,0)
  c.lineTo(150,50)
  c.lineTo(110,136)
  c.lineTo(76,50)
  c.fill()
  c.translate(78,285)
  c.rotate(Math.PI/2)
  c.font = '900 150px Arial'
  c.fillText('VECTOR',0,0)
  const decal = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(logo), transparent: true })
  part(body, new THREE.PlaneGeometry(5,20), decal, 0,45,5.32)
  batch(body)
  return body
}

export function makePad() {
  const pad = new THREE.Group()
  cylinder(pad, carbon, 52, -7.1, 6, 54, 16)
  cylinder(pad, steel, 57, -3.55, 2.5, 57, 32)
  cylinder(pad, carbon, 55, -1.32, 2.4, 55, 32)
  cylinder(pad, metal(0x404a55), 48, -0.12, 0.25, 48, 64)
  const ring = (mat, radius, width, y) => {
    const mesh = part(pad, new THREE.RingGeometry(radius - width,radius,128), mat,0,y,0)
    mesh.rotation.x = -Math.PI / 2
  }
  ring(silver,32,1.2,0.1)
  ring(white,23,1.7,0.1)
  ring(mint,46,1.05,0.1)
  ring(carbon,42,2.3,0.12)
  for (let i = 0; i < 48; i++) {
    const seg = new THREE.Group()
    seg.rotation.y = tau * i / 48
    pad.add(seg)
    box(seg, steel, 0,0,50, 6.05,0.46,5.6)
    box(seg, i % 3 ? carbon : orange,0,0.24,49.4, 5.1,0.18,2)
    box(seg, carbon,0,-4,55.7,5.9,5.8,3.3)
    box(seg, i % 6 ? mint : whiteLight,0,-3.25,57.48,4.85,0.67,0.45)
    box(seg, steel,0,-6.5,54.2,2.6,5.7,4.8)
    if (i % 4 === 0) {
      box(seg, whiteLight,0,0.6,53,2.2,0.9,1.1)
      box(seg, white,0,0.18,35.5,1,0.15,4)
    }
  }
  for (const sign of [-1,1]) {
    box(pad,white,sign * 7,0.2,0,3.7,0.1,21)
    box(pad,steel,sign * 53,2,-5,2,8,2)
    box(pad,beacon,sign * 53,6,-5,1.5,1.7,1.5)
  }
  box(pad,white,0,0.2,0,14,0.1,3.3)
  batch(pad)
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12
    glow(pad,0x4bffdf,Math.cos(a)*54,1,Math.sin(a)*54,13,0.65)
  }
  for (const sign of [-1,1]) glow(pad,0xff501a,sign*53,6.9,-4,12)
  return pad
}
