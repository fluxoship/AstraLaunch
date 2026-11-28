import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import VersionChooser from '../components/VersionChooser'
import { MC_VERSIONS, getMcVersion, setMcVersion } from '../lib/mcVersions'

/* ------------------------------------------------------------------ */
/* Constants and block table                                           */
/* ------------------------------------------------------------------ */

const W = 96
const D = 96
const H = 48
const CH = 16
const NCX = W / CH
const SEA = 18
const REACH = 6
const MAX_EDITS = 8000
const AIR = 0
const WATER = 9

// t: [top, side, bottom] tile names. h: hardness. clear: lets light/faces through. trans: drawn in the transparent pass.
const INFO = {
  1: { name: 'Grass', t: ['grass_top', 'grass_side', 'dirt'], h: 0.6 },
  2: { name: 'Dirt', t: ['dirt', 'dirt', 'dirt'], h: 0.5 },
  3: { name: 'Stone', t: ['stone', 'stone', 'stone'], h: 3 },
  4: { name: 'Wood', t: ['wood_top', 'wood_side', 'wood_top'], h: 2 },
  5: { name: 'Planks', t: ['planks', 'planks', 'planks'], h: 2 },
  6: { name: 'Glass', t: ['glass', 'glass', 'glass'], h: 0.3, clear: true, trans: true },
  7: { name: 'Leaves', t: ['leaves', 'leaves', 'leaves'], h: 0.2, clear: true },
  8: { name: 'Sand', t: ['sand', 'sand', 'sand'], h: 0.5 },
  9: { name: 'Water', t: ['water', 'water', 'water'], h: 0, clear: true, trans: true, liquid: true },
  10: { name: 'Cobblestone', t: ['cobble', 'cobble', 'cobble'], h: 3 },
  11: { name: 'Bricks', t: ['brick', 'brick', 'brick'], h: 3 },
  12: { name: 'Snow', t: ['snow', 'snow', 'snow'], h: 0.2 },
  13: { name: 'Obsidian', t: ['obsidian', 'obsidian', 'obsidian'], h: 8 },
  14: { name: 'Glowstone', t: ['glowstone', 'glowstone', 'glowstone'], h: 0.3, lum: true },
  15: { name: 'Deepslate', t: ['deepslate', 'deepslate', 'deepslate'], h: 4 },
  16: { name: 'Cherry Planks', t: ['cherry', 'cherry', 'cherry'], h: 2 },
}

const TILES = [
  'grass_top', 'grass_side', 'dirt', 'stone', 'wood_top', 'wood_side', 'planks', 'glass', 'leaves',
  'sand', 'water', 'cobble', 'brick', 'snow', 'obsidian', 'glowstone', 'deepslate', 'cherry',
]
const TILE_INDEX = Object.fromEntries(TILES.map((t, i) => [t, i]))
const BASE9 = [1, 2, 3, 4, 5, 6, 7, 8, 9]

// What each version changes: rules, palette, sky/fog and texture style.
const VER = {
  'classic-0.30': {
    creative: true, instant: true, sprint: false, pvp: false, cycle: false, mult: 1,
    sky: 0x99ccff, fog: [220, 400], noise: 6, grass: [95, 170, 60], leaves: [40, 120, 30], palette: BASE9,
    hint: 'Creative mode. Double-tap Space to fly.',
  },
  'alpha-1.1.2': {
    creative: false, instant: false, sprint: false, pvp: false, cycle: false, mult: 1,
    sky: 0x7dff8a, fog: [6, 52], noise: 18, grass: [57, 255, 20], leaves: [30, 205, 25], palette: BASE9,
    hint: 'Survival rules. Blocks take time to break.',
  },
  'beta-1.7.3': {
    creative: false, instant: false, sprint: false, pvp: false, cycle: false, mult: 1,
    sky: 0x8fc3f5, fog: [40, 110], noise: 22, grass: [88, 150, 52], leaves: [48, 110, 34], palette: BASE9,
    hint: 'Survival rules. No sprinting.',
  },
  'release-1.8.9': {
    creative: false, instant: false, sprint: true, pvp: true, cycle: false, mult: 1.25,
    sky: 0x7fb8f0, fog: [50, 130], noise: 22, grass: [96, 160, 56], leaves: [48, 110, 34],
    palette: ['sword', ...BASE9, 10, 11],
    hint: 'Hold Shift to sprint. Right-click with the sword to block-hit.',
  },
  'release-1.21': {
    creative: false, instant: false, sprint: true, pvp: true, cycle: true, mult: 1.6,
    sky: 0x7fb8f0, fog: [55, 140], noise: 28, grass: [100, 172, 60], leaves: [50, 118, 36],
    palette: ['sword', ...BASE9, 10, 11, 12, 13, 14, 15, 16],
    hint: 'Day and night cycle. Hold Shift to sprint.',
  },
}

/* ------------------------------------------------------------------ */
/* Procedural helpers                                                  */
/* ------------------------------------------------------------------ */

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(x, z, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 1013904223)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
const smooth = (t) => t * t * (3 - 2 * t)
function vnoise(x, z, s) {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const u = smooth(x - xi)
  const v = smooth(z - zi)
  const a = hash(xi, zi, s)
  const b = hash(xi + 1, zi, s)
  const c = hash(xi, zi + 1, s)
  const d = hash(xi + 1, zi + 1, s)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x, z, s) {
  let amp = 1
  let f = 1
  let sum = 0
  let norm = 0
  for (let i = 0; i < 4; i++) {
    sum += vnoise(x * f, z * f, s + i * 101) * amp
    norm += amp
    amp *= 0.5
    f *= 2
  }
  return sum / norm
}

// Draws every block texture into one atlas, in the style of the chosen version.
function buildAtlas(cfg) {
  const T = 16
  const canvas = document.createElement('canvas')
  canvas.width = T * TILES.length
  canvas.height = T
  const ctx = canvas.getContext('2d')
  const rand = rng(1337)
  const jit = (c, n) => {
    const d = (rand() - 0.5) * 2 * n
    return [c[0] + d, c[1] + d, c[2] + d]
  }
  const n = cfg.noise
  const DIRT = [134, 96, 67]
  const paint = {
    grass_top: () => jit(cfg.grass, n),
    grass_side: (x, y) => (y < 4 + (rand() < 0.4 ? 1 : 0) ? jit(cfg.grass, n) : jit(DIRT, n)),
    dirt: () => jit(DIRT, n),
    stone: () => jit([125, 125, 125], n),
    wood_top: (x, y) => jit(Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) % 4 < 2 ? [156, 125, 76] : [120, 92, 52], n / 2),
    wood_side: (x) => jit(x % 4 === 0 ? [70, 52, 30] : [102, 78, 46], n / 2),
    planks: (x, y) => jit(y % 4 === 3 ? [110, 80, 45] : [170, 132, 80], n / 2),
    glass: (x, y) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) return [200, 230, 240, 0.9]
      if (x + y === 6 || x + y === 7) return [255, 255, 255, 0.55]
      return [190, 225, 240, 0.16]
    },
    leaves: () => (rand() < 0.22 ? [0, 0, 0, 0] : [...jit(cfg.leaves, n), 1]),
    sand: () => jit([219, 207, 142], n / 2),
    water: () => [...jit([40, 90, 200], 6), 0.62],
    cobble: (x, y) => jit(((x >> 2) + (y >> 2)) % 2 ? [112, 112, 112] : [140, 140, 140], n),
    brick: (x, y) => {
      const off = ((y >> 2) % 2) * 4
      return y % 4 === 3 || (x + off) % 8 === 7 ? jit([190, 180, 170], 4) : jit([150, 70, 52], n / 2)
    },
    snow: () => jit([245, 248, 252], 5),
    obsidian: () => jit(rand() < 0.1 ? [60, 30, 100] : [20, 16, 30], 6),
    glowstone: () => jit(rand() < 0.3 ? [255, 235, 150] : [230, 180, 80], 12),
    deepslate: (x, y) => jit(y % 5 === 0 ? [50, 50, 56] : [70, 70, 76], n / 2),
    cherry: (x, y) => jit(y % 4 === 3 ? [200, 130, 150] : [235, 170, 190], n / 2),
  }
  const clamp = (v) => Math.max(0, Math.min(255, v | 0))
  const urls = {}
  const avg = {}
  TILES.forEach((name, i) => {
    let r = 0
    let g = 0
    let b = 0
    let cnt = 0
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const c = paint[name](x, y)
        const a = c[3] === undefined ? 1 : c[3]
        ctx.fillStyle = `rgba(${clamp(c[0])},${clamp(c[1])},${clamp(c[2])},${a})`
        ctx.fillRect(i * T + x, y, 1, 1)
        if (a > 0.5) {
          r += clamp(c[0]); g += clamp(c[1]); b += clamp(c[2]); cnt += 1
        }
      }
    }
    avg[name] = cnt ? [r / cnt, g / cnt, b / cnt] : [128, 128, 128]
    const one = document.createElement('canvas')
    one.width = T
    one.height = T
    one.getContext('2d').drawImage(canvas, i * T, 0, T, T, 0, 0, T, T)
    urls[name] = one.toDataURL()
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.colorSpace = THREE.SRGBColorSpace
  return { texture, urls, avg }
}

function swordIcon() {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const x = c.getContext('2d')
  for (let i = 0; i < 11; i++) {
    x.fillStyle = '#e6eaf0'
    x.fillRect(13 - i, 2 + i, 2, 2)
    x.fillStyle = '#9aa3b2'
    x.fillRect(12 - i, 3 + i, 1, 1)
  }
  x.fillStyle = '#6b4a22'
  x.fillRect(2, 8, 5, 2)
  x.fillRect(5, 5, 2, 5)
  x.fillStyle = '#4a3318'
  x.fillRect(1, 12, 3, 3)
  return c.toDataURL()
}

let actx = null
function blip(freq = 220, dur = 0.06, vol = 0.03) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const o = actx.createOscillator()
    const g = actx.createGain()
    const t = actx.currentTime
    o.type = 'square'
    o.frequency.setValueAtTime(freq, t)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + dur)
  } catch {
    /* audio unavailable */
  }
}

// Face definitions: normal, corners (bottom-left, bottom-right, top-right, top-left seen from outside), shade, tile slot.
const FACES = [
  { n: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: 0.8, slot: 1 },
  { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: 0.8, slot: 1 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1, slot: 0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: 0.5, slot: 2 },
  { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: 0.7, slot: 1 },
  { n: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: 0.7, slot: 1 },
]
const UVC = [[0, 0], [1, 0], [1, 1], [0, 1]]

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function Minecraft({ api }) {
  const mountRef = useRef(null)
  const ctl = useRef({ start() {}, newWorld() {} })
  const hurtEl = useRef(null)
  const breakEl = useRef(null)
  const [version, setVersion] = useState(getMcVersion)
  const [worldKey, setWorldKey] = useState(0)
  const [phase, setPhase] = useState('menu') // menu | playing | paused
  const [hud, setHud] = useState({ sel: 0, hp: 20, msg: '', score: 0 })
  const [icons, setIcons] = useState({})
  const [note, setNote] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const noPointer = useMemo(() => window.matchMedia?.('(hover: none)').matches, [])
  const cfg = VER[version]
  const verMeta = MC_VERSIONS.find((v) => v.id === version)

  useEffect(() => {
    const host = mountRef.current
    const cfgV = VER[version]
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    } catch {
      setNote('WebGL is not available in this browser, so Minecraft cannot run here.')
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    host.appendChild(renderer.domElement)
    const canvas = renderer.domElement
    setPhase((p) => (p === 'playing' ? 'paused' : p))
    setNote('')

    const scene = new THREE.Scene()
    const sky = new THREE.Color(cfgV.sky)
    scene.background = sky.clone()
    scene.fog = new THREE.Fog(cfgV.sky, cfgV.fog[0], cfgV.fog[1])
    const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 320)
    camera.rotation.order = 'YXZ'
    scene.add(camera)

    const atlas = buildAtlas(cfgV)
    const iconMap = {}
    cfgV.palette.forEach((id) => {
      iconMap[id] = id === 'sword' ? swordIcon() : atlas.urls[INFO[id].t[1]]
    })
    setIcons(iconMap)

    const matO = new THREE.MeshBasicMaterial({ map: atlas.texture, vertexColors: true, alphaTest: 0.5 })
    const matT = new THREE.MeshBasicMaterial({
      map: atlas.texture, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    })

    /* ----- world ----- */
    const blocks = new Uint8Array(W * D * H)
    const idx = (x, y, z) => (y * D + z) * W + x
    const inB = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < W && z < D && y < H
    const get = (x, y, z) => {
      if (y < 0) return 3
      if (y >= H || x < 0 || z < 0 || x >= W || z >= D) return 0
      return blocks[idx(x, y, z)]
    }
    const saved = api.loadSave()
    const seed = saved?.seed ?? Math.floor(Math.random() * 1e6)
    const heightAt = (x, z) =>
      Math.max(4, Math.min(H - 10, Math.floor(10 + fbm(x / 38, z / 38, seed) * 26 + (fbm(x / 12, z / 12, seed + 7) - 0.5) * 5)))

    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const h = heightAt(x, z)
        const shore = h <= SEA + 1
        for (let y = 0; y <= h; y++) {
          let b = 3
          if (y === h) b = shore ? 8 : 1
          else if (y >= h - 3) b = shore ? 8 : 2
          blocks[idx(x, y, z)] = b
        }
        for (let y = h + 1; y <= SEA; y++) blocks[idx(x, y, z)] = WATER
      }
    }
    for (let z = 4; z < D - 4; z++) {
      for (let x = 4; x < W - 4; x++) {
        const h = heightAt(x, z)
        if (h <= SEA + 1 || hash(x, z, seed + 3) >= 0.011) continue
        const th = 4 + Math.floor(hash(x, z, seed + 5) * 2)
        for (let y = 1; y <= th; y++) blocks[idx(x, h + y, z)] = 4
        for (let dy = th - 2; dy <= th + 1; dy++) {
          const rad = dy >= th ? 1 : 2
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy >= th || hash(x + dx, z + dz, seed + dy) < 0.5)) continue
              const X = x + dx
              const Z = z + dz
              const Y = h + dy
              if (inB(X, Y, Z) && blocks[idx(X, Y, Z)] === 0) blocks[idx(X, Y, Z)] = 7
            }
          }
        }
      }
    }

    // Player edits are stored as [index, block, index, block, ...] on top of the seeded terrain.
    const edits = new Map()
    if (Array.isArray(saved?.edits)) {
      for (let i = 0; i + 1 < saved.edits.length; i += 2) {
        const k = saved.edits[i]
        if (k >= 0 && k < blocks.length) {
          blocks[k] = saved.edits[i + 1]
          edits.set(k, saved.edits[i + 1])
        }
      }
    }
    const topY = (x, z) => {
      for (let y = H - 1; y >= 0; y--) {
        const b = blocks[idx(x, y, z)]
        if (b && b !== WATER) return y
      }
      return 0
    }
    let sx = W / 2
    let sz = D / 2
    for (let r = 0; r < 30; r++) {
      if (topY(W / 2 + r, D / 2) > SEA + 1) { sx = W / 2 + r; sz = D / 2; break }
    }
    const spawn = { x: sx + 0.5, y: topY(sx, sz) + 1, z: sz + 0.5 }

    /* ----- meshing ----- */
    const chunks = new Map()
    const dirtyChunks = new Set()
    const chunkKey = (cx, cz) => cz * NCX + cx
    const dirtyAt = (x, z) => {
      const cx = Math.floor(x / CH)
      const cz = Math.floor(z / CH)
      dirtyChunks.add(chunkKey(cx, cz))
      if (x % CH === 0 && cx > 0) dirtyChunks.add(chunkKey(cx - 1, cz))
      if (x % CH === CH - 1 && cx < NCX - 1) dirtyChunks.add(chunkKey(cx + 1, cz))
      if (z % CH === 0 && cz > 0) dirtyChunks.add(chunkKey(cx, cz - 1))
      if (z % CH === CH - 1 && cz < NCX - 1) dirtyChunks.add(chunkKey(cx, cz + 1))
    }

    const makeBuf = () => ({ p: [], u: [], c: [], i: [], n: 0 })
    function pushFace(buf, x, y, z, b, F) {
      const info = INFO[b]
      const ti = TILE_INDEX[info.t[F.slot]]
      const shade = info.lum ? 1 : F.s
      for (let k = 0; k < 4; k++) {
        const c = F.c[k]
        let py = y + c[1]
        if (b === WATER && c[1] === 1 && get(x, y + 1, z) !== WATER) py -= 0.1
        buf.p.push(x + c[0], py, z + c[2])
        buf.u.push((ti + 0.02 + UVC[k][0] * 0.96) / TILES.length, 0.02 + UVC[k][1] * 0.96)
        buf.c.push(shade, shade, shade)
      }
      const o = buf.n
      buf.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
      buf.n += 4
    }
    function toGeometry(buf) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(buf.p, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.u, 2))
      g.setAttribute('color', new THREE.Float32BufferAttribute(buf.c, 3))
      g.setIndex(buf.i)
      g.computeBoundingSphere()
      return g
    }
    function buildChunk(cx, cz) {
      const o = makeBuf()
      const t = makeBuf()
      for (let y = 0; y < H; y++) {
        for (let z = cz * CH; z < cz * CH + CH; z++) {
          for (let x = cx * CH; x < cx * CH + CH; x++) {
            const b = blocks[idx(x, y, z)]
            if (!b) continue
            const info = INFO[b]
            const buf = info.trans ? t : o
            for (let f = 0; f < 6; f++) {
              const F = FACES[f]
              const nb = get(x + F.n[0], y + F.n[1], z + F.n[2])
              if (nb === b && info.clear) continue
              if (nb && !INFO[nb].clear) continue
              pushFace(buf, x, y, z, b, F)
            }
          }
        }
      }
      const key = chunkKey(cx, cz)
      let entry = chunks.get(key)
      if (!entry) {
        entry = { o: new THREE.Mesh(new THREE.BufferGeometry(), matO), t: new THREE.Mesh(new THREE.BufferGeometry(), matT) }
        entry.t.renderOrder = 1
        scene.add(entry.o, entry.t)
        chunks.set(key, entry)
      }
      entry.o.geometry.dispose()
      entry.t.geometry.dispose()
      entry.o.geometry = toGeometry(o)
      entry.t.geometry = toGeometry(t)
    }
    for (let cz = 0; cz < NCX; cz++) for (let cx = 0; cx < NCX; cx++) buildChunk(cx, cz)

    let dirtySave = false
    function setBlock(x, y, z, id) {
      if (!inB(x, y, z)) return
      const k = idx(x, y, z)
      blocks[k] = id
      if (edits.size < MAX_EDITS || edits.has(k)) edits.set(k, id)
      dirtySave = true
      dirtyAt(x, z)
    }

    /* ----- player and game state ----- */
    const S = { broken: 0, placed: 0, kills: 0, ...(saved?.stats || {}) }
    const P = {
      x: spawn.x, y: spawn.y, z: spawn.z, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, onGround: false, fly: false, hp: 20,
    }
    if (Array.isArray(saved?.p) && saved.p.length === 5 && saved.p.every(Number.isFinite) && inB(Math.floor(saved.p[0]), Math.floor(saved.p[1]), Math.floor(saved.p[2]))) {
      ;[P.x, P.y, P.z, P.yaw, P.pitch] = saved.p
    }
    const palette = cfgV.palette
    const G = {
      state: 'idle', keys: {}, lmb: false, rmb: false, sel: Math.min(saved?.sel || 0, palette.length - 1),
      swing: 0, atkCool: 0, placeCool: 0, breakCool: 0, hudT: 0, msg: '', msgUntil: 0, t: 0, flyTap: -9, daylight: 1,
    }
    if (cfgV.pvp && palette[G.sel] !== 'sword' && !saved) G.sel = 0
    let brk = null
    let target = null
    let discard = false

    const solidAt = (x, y, z) => {
      if (y < 0) return true
      if (y >= H) return false
      if (x < 0 || z < 0 || x >= W || z >= D) return true
      const b = blocks[idx(x, y, z)]
      return b !== 0 && b !== WATER
    }
    const hits = (px, py, pz) => {
      const r = 0.3
      for (let x = Math.floor(px - r); x <= Math.floor(px + r); x++) {
        for (let z = Math.floor(pz - r); z <= Math.floor(pz + r); z++) {
          for (let y = Math.floor(py); y <= Math.floor(py + 1.79); y++) if (solidAt(x, y, z)) return true
        }
      }
      return false
    }
    const overlapsPlayer = (bx, by, bz) =>
      bx < P.x + 0.3 && bx + 1 > P.x - 0.3 && by < P.y + 1.8 && by + 1 > P.y && bz < P.z + 0.3 && bz + 1 > P.z - 0.3

    function raycast(ox, oy, oz, dx, dy, dz, max) {
      let x = Math.floor(ox)
      let y = Math.floor(oy)
      let z = Math.floor(oz)
      const sxn = Math.sign(dx)
      const syn = Math.sign(dy)
      const szn = Math.sign(dz)
      const tdx = dx ? Math.abs(1 / dx) : Infinity
      const tdy = dy ? Math.abs(1 / dy) : Infinity
      const tdz = dz ? Math.abs(1 / dz) : Infinity
      let tmx = dx > 0 ? (x + 1 - ox) / dx : dx < 0 ? (ox - x) / -dx : Infinity
      let tmy = dy > 0 ? (y + 1 - oy) / dy : dy < 0 ? (oy - y) / -dy : Infinity
      let tmz = dz > 0 ? (z + 1 - oz) / dz : dz < 0 ? (oz - z) / -dz : Infinity
      let nx = 0
      let ny = 0
      let nz = 0
      let t = 0
      while (t <= max) {
        if (inB(x, y, z)) {
          const b = blocks[idx(x, y, z)]
          if (b && b !== WATER) return { x, y, z, nx, ny, nz, t, b }
        }
        if (tmx < tmy && tmx < tmz) { x += sxn; t = tmx; tmx += tdx; nx = -sxn; ny = 0; nz = 0 }
        else if (tmy < tmz) { y += syn; t = tmy; tmy += tdy; nx = 0; ny = -syn; nz = 0 }
        else { z += szn; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -szn }
      }
      return null
    }

    /* ----- viewmodel, outline ----- */
    const hand = new THREE.Group()
    camera.add(hand)
    const setHand = (item) => {
      while (hand.children.length) {
        const c = hand.children.pop()
        c.geometry?.dispose()
        c.material?.dispose()
      }
      if (item === 'sword') {
        const mk = (w, h, d, col, y) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: col }))
          m.position.y = y
          hand.add(m)
        }
        mk(0.05, 0.55, 0.1, 0xd5dae3, 0.3)
        mk(0.22, 0.05, 0.12, 0x6b4a22, 0)
        mk(0.05, 0.18, 0.07, 0x4a3318, -0.12)
      } else {
        const a = atlas.avg[INFO[item].t[1]]
        const col = new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace)
        hand.add(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), new THREE.MeshBasicMaterial({ color: col })))
      }
    }
    setHand(palette[G.sel])
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
      new THREE.LineBasicMaterial({ color: 0x000000 }),
    )
    outline.visible = false
    scene.add(outline)

    /* ----- training bots (1.8.9 and 1.21) ----- */
    const dummies = []
    const dGeoBody = new THREE.BoxGeometry(0.6, 0.9, 0.35)
    const dGeoHead = new THREE.BoxGeometry(0.4, 0.4, 0.4)
    function spawnDummy() {
      for (let i = 0; i < 30; i++) {
        const a = Math.random() * Math.PI * 2
        const r = 10 + Math.random() * 8
        const x = Math.max(2, Math.min(W - 2, P.x + Math.cos(a) * r))
        const z = Math.max(2, Math.min(D - 2, P.z + Math.sin(a) * r))
        if (topY(Math.floor(x), Math.floor(z)) <= SEA) continue
        const g = new THREE.Group()
        const mb = new THREE.MeshBasicMaterial({ color: 0xef4444 })
        const mh = new THREE.MeshBasicMaterial({ color: 0xb91c1c })
        const body = new THREE.Mesh(dGeoBody, mb)
        body.position.y = 0.65
        const head = new THREE.Mesh(dGeoHead, mh)
        head.position.y = 1.35
        g.add(body, head)
        scene.add(g)
        dummies.push({ g, mb, mh, x, y: 0, z, hp: 20, atk: 1, kx: 0, kz: 0, flash: 0 })
        return
      }
    }
    if (cfgV.pvp) for (let i = 0; i < 3; i++) spawnDummy()

    const say = (text, secs = 2.5) => {
      G.msg = text
      G.msgUntil = G.t + secs
    }
    function hurt(d) {
      const blocking = G.rmb && palette[G.sel] === 'sword'
      P.hp -= blocking ? d * 0.5 : d
      if (hurtEl.current) hurtEl.current.style.opacity = '0.55'
      blip(110, 0.12, 0.04)
      if (P.hp <= 0) {
        P.hp = 20
        Object.assign(P, { x: spawn.x, y: spawn.y, z: spawn.z, vx: 0, vy: 0, vz: 0 })
        say('You were knocked out and respawned.')
      }
    }
    function attackDummy(d) {
      const sword = palette[G.sel] === 'sword'
      d.hp -= sword ? 7 : 2
      d.flash = 0.15
      const k = sword ? 7 : 4
      d.kx = -Math.sin(P.yaw) * k
      d.kz = -Math.cos(P.yaw) * k
      G.swing = 1
      blip(520, 0.05, 0.04)
      if (d.hp <= 0) {
        scene.remove(d.g)
        d.mb.dispose()
        d.mh.dispose()
        dummies.splice(dummies.indexOf(d), 1)
        S.kills += 1
        dirtySave = true
        say('Bot down. +25 points')
        setTimeout(() => G.state !== 'dead' && spawnDummy(), 1500)
      }
    }
    const dirV = new THREE.Vector3()
    function findDummy() {
      camera.getWorldDirection(dirV)
      const ox = P.x
      const oy = P.y + 1.62
      const oz = P.z
      let best = null
      for (const d of dummies) {
        const vx = d.x - ox
        const vy = d.y + 0.9 - oy
        const vz = d.z - oz
        const t = vx * dirV.x + vy * dirV.y + vz * dirV.z
        if (t < 0.2 || t > 3.6) continue
        if (vx * vx + vy * vy + vz * vz - t * t < 0.5 * 0.5 && (!best || t < best.t)) best = { d, t }
      }
      return best
    }

    /* ----- persistence ----- */
    const persist = () => {
      if (discard) return
      const e = []
      edits.forEach((v, k) => e.push(k, v))
      api.saveGame({
        seed, edits: e, p: [P.x, P.y, P.z, P.yaw, P.pitch], sel: G.sel, stats: { ...S }, version,
      })
      api.submitScore(S.broken + S.placed * 2 + S.kills * 25)
      dirtySave = false
    }
    const autosave = setInterval(() => dirtySave && persist(), 15000)

    /* ----- controls ----- */
    const lock = () => {
      try {
        const p = canvas.requestPointerLock?.()
        p?.catch?.(() => setNote('The browser refused mouse capture. Click the button again.'))
      } catch {
        setNote('Mouse capture is not supported here.')
      }
    }
    ctl.current = {
      start() {
        setNote('')
        G.state = 'playing'
        setPhase('playing')
        lock()
      },
      newWorld() {
        discard = true
        api.saveGame({ seed: Math.floor(Math.random() * 1e6), edits: [], p: null, sel: 0, stats: { broken: 0, placed: 0, kills: 0 }, version })
        setWorldKey((k) => k + 1)
      },
    }
    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas
      if (locked) {
        G.state = 'playing'
        setPhase('playing')
      } else if (G.state === 'playing') {
        G.state = 'paused'
        G.keys = {}
        G.lmb = false
        G.rmb = false
        setPhase('paused')
        persist()
      }
    }
    const onLockError = () => setNote('Could not capture the mouse. Click the button again.')
    const onMouseMove = (e) => {
      if (document.pointerLockElement !== canvas || G.state !== 'playing') return
      P.yaw -= e.movementX * 0.0022
      P.pitch = Math.max(-1.54, Math.min(1.54, P.pitch - e.movementY * 0.0022))
    }
    const selectItem = (i) => {
      G.sel = ((i % palette.length) + palette.length) % palette.length
      setHand(palette[G.sel])
    }
    const onMouseDown = (e) => {
      if (G.state !== 'playing') return
      if (e.button === 0) G.lmb = true
      if (e.button === 2) { G.rmb = true; G.placeCool = 0 }
    }
    const onMouseUp = (e) => {
      if (e.button === 0) G.lmb = false
      if (e.button === 2) G.rmb = false
    }
    const onWheel = (e) => {
      if (G.state !== 'playing') return
      e.preventDefault()
      selectItem(G.sel + (e.deltaY > 0 ? 1 : -1))
    }
    const onKeyDown = (e) => {
      if (G.state !== 'playing') return
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      G.keys[e.code] = true
      if (e.code === 'Space' && cfgV.creative) {
        if (G.t - G.flyTap < 0.3) { P.fly = !P.fly; P.vy = 0 }
        G.flyTap = G.t
      }
      const dm = /^Digit([1-9])$/.exec(e.code)
      if (dm) {
        const i = Math.floor(G.sel / 9) * 9 + Number(dm[1]) - 1
        if (i < palette.length) selectItem(i)
      }
      if (e.code === 'KeyE' || e.code === 'KeyQ') {
        const pages = Math.ceil(palette.length / 9)
        const page = (Math.floor(G.sel / 9) + (e.code === 'KeyE' ? 1 : pages - 1)) % pages
        selectItem(page * 9)
      }
    }
    const onKeyUp = (e) => { G.keys[e.code] = false }
    const noMenu = (e) => e.preventDefault()
    const onVis = () => document.visibilityState === 'hidden' && persist()

    document.addEventListener('pointerlockchange', onLockChange)
    document.addEventListener('pointerlockerror', onLockError)
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('visibilitychange', onVis)
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('contextmenu', noMenu)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    const resize = () => {
      const w = host.clientWidth || 640
      const h = host.clientHeight || 360
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    resize()

    /* ----- per-frame update ----- */
    const nightSky = new THREE.Color(0x050a14)
    const waterFog = new THREE.Color(0x1a3a8a)
    const tmpC = new THREE.Color()
    let last = performance.now()
    let raf = 0

    function update(dt) {
      G.t += dt
      const k = G.keys
      const item = palette[G.sel]
      const inWater = get(Math.floor(P.x), Math.floor(P.y + 0.5), Math.floor(P.z)) === WATER

      // Movement
      const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)
      const s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)
      const sprinting = cfgV.sprint && (k.ShiftLeft || k.ShiftRight) && f > 0
      const blocking = cfgV.pvp && G.rmb && item === 'sword'
      let speed = P.fly ? 10.5 : sprinting ? 5.8 : 4.3
      if (blocking) speed *= 0.8
      if (inWater) speed *= 0.55
      const len = Math.hypot(f, s) || 1
      const sin = Math.sin(P.yaw)
      const cos = Math.cos(P.yaw)
      P.vx = ((-sin * f + cos * s) / len) * speed
      P.vz = ((-cos * f - sin * s) / len) * speed
      if (P.fly) {
        P.vy = ((k.Space ? 1 : 0) - (k.ShiftLeft ? 1 : 0)) * 8
      } else if (inWater) {
        P.vy = Math.max(P.vy - 8 * dt, -3)
        if (k.Space) P.vy = 3.2
      } else {
        P.vy -= 28 * dt
        if (k.Space && P.onGround) { P.vy = 8.6; P.onGround = false }
      }
      const nx = P.x + P.vx * dt
      if (!hits(nx, P.y, P.z)) P.x = nx
      const nz = P.z + P.vz * dt
      if (!hits(P.x, P.y, nz)) P.z = nz
      const ny = P.y + P.vy * dt
      if (!hits(P.x, ny, P.z)) { P.y = ny; P.onGround = false }
      else { if (P.vy < 0) { P.onGround = true; if (P.fly) P.fly = false } P.vy = 0 }
      if (P.y < -10) Object.assign(P, { x: spawn.x, y: spawn.y, z: spawn.z, vy: 0 })

      // Targeting
      camera.getWorldDirection(dirV)
      const ox = P.x
      const oy = P.y + 1.62
      const oz = P.z
      target = raycast(ox, oy, oz, dirV.x, dirV.y, dirV.z, REACH)
      outline.visible = !!target
      if (target) outline.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5)

      G.atkCool -= dt
      G.placeCool -= dt
      G.breakCool -= dt

      // Break / attack
      let progress = 0
      if (G.lmb) {
        const dm = cfgV.pvp ? findDummy() : null
        if (dm && (!target || dm.t < target.t)) {
          brk = null
          if (G.atkCool <= 0) { attackDummy(dm.d); G.atkCool = 0.45 }
        } else if (target) {
          if (!brk || brk.x !== target.x || brk.y !== target.y || brk.z !== target.z) brk = { x: target.x, y: target.y, z: target.z, p: 0 }
          const hard = INFO[target.b].h
          if (cfgV.instant) {
            if (G.breakCool <= 0) { brk.p = 1; G.breakCool = 0.18 }
          } else {
            brk.p += (dt * cfgV.mult) / (hard * 0.5 || 0.1)
          }
          progress = Math.min(1, brk.p)
          if (brk.p >= 1) {
            setBlock(brk.x, brk.y, brk.z, AIR)
            S.broken += 1
            G.swing = 1
            blip(160, 0.07, 0.04)
            brk = null
            progress = 0
          }
        } else {
          brk = null
        }
      } else {
        brk = null
      }
      if (breakEl.current) breakEl.current.style.width = `${progress * 100}%`

      // Place
      if (G.rmb && item !== 'sword' && target && G.placeCool <= 0) {
        const bx = target.x + target.nx
        const by = target.y + target.ny
        const bz = target.z + target.nz
        const cur = get(bx, by, bz)
        if (inB(bx, by, bz) && (cur === AIR || cur === WATER) && !(INFO[item].liquid ? false : overlapsPlayer(bx, by, bz))) {
          setBlock(bx, by, bz, item)
          S.placed += 1
          G.swing = 1
          G.placeCool = 0.22
          blip(300, 0.05, 0.03)
        }
      }

      // Bots
      if (cfgV.pvp) {
        for (const d of dummies) {
          const dx = P.x - d.x
          const dz = P.z - d.z
          const dist = Math.hypot(dx, dz) || 1
          const sp = cfgV.cycle ? 2.6 : 2.2
          if (dist > 1.2) { d.x += (dx / dist) * sp * dt; d.z += (dz / dist) * sp * dt }
          d.x = Math.max(1, Math.min(W - 1, d.x + d.kx * dt))
          d.z = Math.max(1, Math.min(D - 1, d.z + d.kz * dt))
          d.kx *= 0.88
          d.kz *= 0.88
          d.y = topY(Math.floor(d.x), Math.floor(d.z)) + 1
          d.flash = Math.max(0, d.flash - dt)
          d.mb.color.setHex(d.flash > 0 ? 0xffffff : 0xef4444)
          d.g.position.set(d.x, d.y, d.z)
          d.g.rotation.y = Math.atan2(dx, dz)
          d.atk -= dt
          if (dist < 1.5 && Math.abs(P.y - d.y) < 1.6 && d.atk <= 0) { d.atk = 1.1; hurt(2) }
        }
      }
      P.hp = Math.min(20, P.hp + dt * 0.25)

      // Sky, fog, day and night
      let light = 1
      let skyNow = tmpC.setHex(cfgV.sky)
      if (cfgV.cycle) {
        const phase = (G.t / 240 + 0.2) % 1
        const dl = Math.max(0.22, Math.min(1, 0.55 + 0.7 * Math.sin(phase * Math.PI * 2)))
        G.daylight = dl
        light = 0.35 + 0.65 * dl
        skyNow = tmpC.setHex(cfgV.sky).lerp(nightSky, 1 - (dl - 0.22) / 0.78)
      }
      const camWater = get(Math.floor(P.x), Math.floor(P.y + 1.62), Math.floor(P.z)) === WATER
      if (camWater) {
        scene.background.copy(waterFog)
        scene.fog.color.copy(waterFog)
        scene.fog.near = 0.5
        scene.fog.far = 16
      } else {
        scene.background.copy(skyNow)
        scene.fog.color.copy(skyNow)
        scene.fog.near = cfgV.fog[0]
        scene.fog.far = cfgV.fog[1]
      }
      matO.color.setScalar(light)
      matT.color.setScalar(light)

      camera.fov += ((sprinting ? 82 : 75) - camera.fov) * Math.min(1, dt * 8)
      camera.updateProjectionMatrix()
      G.swing = Math.max(0, G.swing - dt * 4.5)

      G.hudT += dt
      if (G.hudT > 0.12) {
        G.hudT = 0
        setHud({
          sel: G.sel, hp: Math.ceil(P.hp), msg: G.t < G.msgUntil ? G.msg : '',
          score: S.broken + S.placed * 2 + S.kills * 25,
        })
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (G.state === 'playing') update(dt)

      let rebuilt = 0
      for (const key of dirtyChunks) {
        buildChunk(key % NCX, Math.floor(key / NCX))
        dirtyChunks.delete(key)
        if (++rebuilt >= 6) break
      }
      if (hurtEl.current) hurtEl.current.style.opacity = String(Math.max(0, parseFloat(hurtEl.current.style.opacity || '0') - dt * 1.5))

      camera.position.set(P.x, P.y + 1.62, P.z)
      camera.rotation.y = P.yaw
      camera.rotation.x = P.pitch
      const item = palette[G.sel]
      const blocking = cfgV.pvp && G.rmb && item === 'sword' && G.state === 'playing'
      const sw = Math.sin(G.swing * Math.PI)
      if (item === 'sword') {
        if (blocking) { hand.position.set(0.12, -0.28, -0.55); hand.rotation.set(-0.9, 0.5, -1.2) }
        else { hand.position.set(0.38 - sw * 0.1, -0.36 + sw * 0.05, -0.62 - sw * 0.15); hand.rotation.set(-0.2 - sw * 1.1, -0.4, -0.5) }
      } else {
        hand.position.set(0.38, -0.36 - sw * 0.06, -0.62 - sw * 0.12)
        hand.rotation.set(0.15 - sw * 0.9, -0.5, 0.1)
      }
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      G.state = 'dead'
      clearInterval(autosave)
      persist()
      cancelAnimationFrame(raf)
      ro.disconnect()
      document.removeEventListener('pointerlockchange', onLockChange)
      document.removeEventListener('pointerlockerror', onLockError)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      if (document.pointerLockElement === canvas) document.exitPointerLock?.()
      chunks.forEach((c) => { c.o.geometry.dispose(); c.t.geometry.dispose() })
      scene.traverse((o) => {
        if (o.isMesh && (o.material === matO || o.material === matT)) return
        o.geometry?.dispose?.()
        o.material?.dispose?.()
      })
      matO.dispose()
      matT.dispose()
      atlas.texture.dispose()
      renderer.dispose()
      canvas.remove()
      actx?.close?.()
      actx = null
    }
  }, [api, version, worldKey])

  const chooseVersion = (v) => {
    setMcVersion(v)
    setVersion(v)
  }

  const page = Math.floor(hud.sel / 9)
  const slots = cfg.palette.slice(page * 9, page * 9 + 9)
  const item = cfg.palette[hud.sel]

  return (
    <div className="mc">
      <div className="mc-view" ref={mountRef} />
      {phase === 'playing' && (
        <div className="mc-hud" aria-hidden="true">
          <div className="mc-top">
            <span><b>{verMeta.label}</b></span>
            <span>Score <b>{hud.score}</b></span>
            <span>{item === 'sword' ? 'Sword' : INFO[item]?.name}</span>
          </div>
          {hud.msg && <div className="mc-msg">{hud.msg}</div>}
          <div className="crosshair plus"><i /><i /></div>
          <div className="mc-break"><span ref={breakEl} /></div>
          {cfg.pvp && <div className="hp mc-hp"><span style={{ width: `${(hud.hp / 20) * 100}%` }} /><em>{hud.hp}</em></div>}
          <div className="hotbar">
            {slots.map((id, i) => (
              <div key={id} className={`slot ${page * 9 + i === hud.sel ? 'sel' : ''}`}>
                <img src={icons[id]} alt="" />
                <small>{i + 1}</small>
              </div>
            ))}
          </div>
        </div>
      )}
      <div ref={hurtEl} className="fps-hurt" />
      {phase !== 'playing' && (
        <div className="overlay fps-menu mc-menu">
          <h3>{phase === 'paused' ? 'Paused' : 'Minecraft'}</h3>
          <p className="hint">{cfg.hint}</p>
          <VersionChooser value={version} onChange={chooseVersion} compact />
          {note && <p className="hint bad">{note}</p>}
          {noPointer ? (
            <p className="hint bad">Minecraft needs a mouse and keyboard. Open it on a desktop or laptop.</p>
          ) : (
            <button className="btn launch" onClick={() => ctl.current.start()}>
              {phase === 'paused' ? 'Resume' : 'Play'}
            </button>
          )}
          <div className="row">
            {confirmReset ? (
              <>
                <button className="btn small danger" onClick={() => { setConfirmReset(false); ctl.current.newWorld() }}>Yes, delete this world</button>
                <button className="btn small ghost" onClick={() => setConfirmReset(false)}>Keep it</button>
              </>
            ) : (
              <button className="btn small ghost" onClick={() => setConfirmReset(true)}>New world</button>
            )}
          </div>
          <p className="hint">WASD move, Space jump, left click break, right click place, 1-9 or wheel to pick, Q/E hotbar page, Esc pause.</p>
        </div>
      )}
    </div>
  )
}
