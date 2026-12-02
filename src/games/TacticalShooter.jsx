import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

const ARENA = 30
const MAX_ENEMIES = 8

// ---------------------------------------------------------------------------
// Weapon definitions. Slot order maps to hotbar keys 1–4.
// ---------------------------------------------------------------------------
const WEAPONS = [
  {
    id: 'carbine',
    name: 'VK-7 Carbine',
    short: 'VK-7',
    auto: true,
    mag: 30,
    reload: 1.55,
    fireInterval: 0.095,
    damage: 22,
    headMult: 1.85,
    recoil: 0.021,
    recoilMax: 0.10,
    spreadHip: 0.018,
    spreadAds: 0.004,
    spreadCrouch: 0.010,
    adsFov: 55,
    scope: false,
    pellets: 1,
    tracerColor: 0x38bdf8,
    muzzle: 0x38bdf8,
    audio: { freq: 195, dur: 0.07, type: 'square', vol: 0.045 },
  },
  {
    id: 'sniper',
    name: 'SR-9 Longbow',
    short: 'SR-9',
    auto: false,
    mag: 5,
    reload: 2.3,
    fireInterval: 0.85,
    damage: 90,
    headMult: 2.44,
    recoil: 0.075,
    recoilMax: 0.22,
    spreadHip: 0.030,
    spreadAds: 0.0012,
    spreadCrouch: 0.020,
    adsFov: 22,
    scope: true,
    pellets: 1,
    tracerColor: 0xf0fdff,
    muzzle: 0xd9f3ff,
    audio: { freq: 130, dur: 0.18, type: 'sawtooth', vol: 0.06 },
  },
  {
    id: 'smg',
    name: 'MX-12 SMG',
    short: 'MX-12',
    auto: true,
    mag: 40,
    reload: 1.15,
    fireInterval: 0.06,
    damage: 14,
    headMult: 1.85,
    recoil: 0.030,
    recoilMax: 0.14,
    spreadHip: 0.026,
    spreadAds: 0.010,
    spreadCrouch: 0.016,
    adsFov: 62,
    scope: false,
    pellets: 1,
    tracerColor: 0x7dd3fc,
    muzzle: 0x7dd3fc,
    audio: { freq: 230, dur: 0.05, type: 'square', vol: 0.035 },
  },
  {
    id: 'shotgun',
    name: 'BR-3 Breach',
    short: 'BR-3',
    auto: false,
    mag: 7,
    reload: 1.9,
    fireInterval: 0.70,
    damage: 12,
    headMult: 3.3,
    recoil: 0.085,
    recoilMax: 0.24,
    spreadHip: 0.075,
    spreadAds: 0.045,
    spreadCrouch: 0.060,
    adsFov: 66,
    scope: false,
    pellets: 8,
    tracerColor: 0xffc857,
    muzzle: 0xffb45a,
    audio: { freq: 90, dur: 0.16, type: 'sawtooth', vol: 0.06 },
  },
]

// Static cover boxes (cx, cz, width, height, depth).
const BOXES = [
  [-8, -6, 4, 3, 4],
  [9, -9, 5, 2, 3],
  [0, 8, 6, 2.4, 2],
  [-14, 10, 3, 4, 5],
  [14, 7, 4, 3, 4],
  [-4, -16, 7, 2, 2],
  [17, -16, 3, 3, 3],
  [-19, -5, 3, 2.6, 6],
  [5, -2, 2.4, 2, 2.4],
  [-10, 19, 5, 2.4, 2],
  [-22, 16, 2.4, 2.4, 2.4],
  [-19, 18, 2.4, 2.4, 2.4],
  [20, 20, 3, 2, 3],
  [18, 17, 3, 2, 3],
  [-24, -22, 4, 2.6, 1.4],
  [22, -24, 1.4, 2.6, 4],
]

// Tall emissive pillars.
const PILLARS = [
  [-26, -26, 1.6],
  [26, -26, 1.6],
  [-26, 26, 1.6],
  [26, 26, 1.6],
]

// Central raised platform — jumpable.
const PLATFORM = { x: 0, z: -2, r: 4.2, h: 1.1 }

const AABBS = BOXES.map(([cx, cz, w, , d]) => ({
  minX: cx - w / 2,
  maxX: cx + w / 2,
  minZ: cz - d / 2,
  maxZ: cz + d / 2,
}))
const PILLAR_AABBS = PILLARS.map(([cx, cz, w]) => ({
  minX: cx - w / 2,
  maxX: cx + w / 2,
  minZ: cz - w / 2,
  maxZ: cz + w / 2,
}))

function blockedXZ(x, z, r) {
  if (Math.abs(x) > ARENA - r - 0.35 || Math.abs(z) > ARENA - r - 0.35) return true
  for (const b of AABBS) if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true
  for (const b of PILLAR_AABBS) if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true
  return false
}

function groundHeight(x, z) {
  const dx = x - PLATFORM.x
  const dz = z - PLATFORM.z
  if (dx * dx + dz * dz < PLATFORM.r * PLATFORM.r) return PLATFORM.h
  return 0
}

let actx = null
function sfx(freq, dur, type = 'square', vol = 0.035, jitter = 0.04) {
  if (typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const o = actx.createOscillator()
    const g = actx.createGain()
    const t = actx.currentTime
    o.type = type
    const j = 1 + (Math.random() * 2 - 1) * jitter
    o.frequency.setValueAtTime(Math.max(30, freq * j), t)
    o.frequency.exponentialRampToValueAtTime(Math.max(40, (freq * j) / 3), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + dur)
  } catch {
    /* audio unavailable */
  }
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// ---------------------------------------------------------------------------
// Enemy archetypes
// ---------------------------------------------------------------------------
const ENEMY_TYPES = {
  grunt: {
    label: 'Grunt',
    hp: 100,
    speed: 2.6,
    color: 0x1e293b,
    armor: 0x475569,
    accent: 0x94a3b8,
    scale: 1,
    fireEvery: [0.85, 1.35],
    damage: 6,
    accuracy: 0.5,
    burst: [1, 2],
    range: 26,
    score: 100,
  },
  rusher: {
    label: 'Rusher',
    hp: 70,
    speed: 4.6,
    color: 0x991b1b,
    armor: 0xb91c1c,
    accent: 0xfca5a5,
    scale: 0.92,
    fireEvery: [0.6, 0.9],
    damage: 4,
    accuracy: 0.35,
    burst: [2, 3],
    range: 12,
    score: 120,
  },
  marksman: {
    label: 'Marksman',
    hp: 85,
    speed: 2.1,
    color: 0x1e3a8a,
    armor: 0x1d4ed8,
    accent: 0x38bdf8,
    scale: 1.02,
    fireEvery: [1.9, 2.4],
    damage: 18,
    accuracy: 0.72,
    burst: [1, 1],
    range: 34,
    score: 180,
  },
  heavy: {
    label: 'Heavy',
    hp: 240,
    speed: 1.7,
    color: 0x374151,
    armor: 0x111827,
    accent: 0xf59e0b,
    scale: 1.35,
    fireEvery: [1.8, 2.2],
    damage: 9,
    accuracy: 0.42,
    burst: [3, 4],
    range: 18,
    score: 260,
  },
}

export default function TacticalShooter({ api }) {
  const mountRef = useRef(null)
  const ctl = useRef({ start() {}, resume() {}, swap() {} })
  const hitEl = useRef(null)
  const hurtEl = useRef(null)
  const hpFillRef = useRef(null)
  const stFillRef = useRef(null)
  const saved = useRef(api.loadSave() || { kills: 0, headshots: 0, bestWave: 0, sens: 1 })
  const [phase, setPhase] = useState('menu')
  const [hud, setHud] = useState({
    hp: 100,
    stamina: 100,
    ammo: WEAPONS[0].mag,
    magSize: WEAPONS[0].mag,
    reserve: WEAPONS[0].mag * 6,
    weaponIdx: 0,
    weaponName: WEAPONS[0].name,
    reloadProgress: 0,
    reloading: false,
    sliding: false,
    crouching: false,
    aiming: false,
    scoped: false,
    wave: 1,
    score: 0,
    kills: 0,
    banner: '',
    swapBanner: '',
    lowAmmo: false,
    lowHp: false,
    hitPulse: 0,
    hotbar: WEAPONS.map((w) => ({ ammo: w.mag, mag: w.mag, reloading: false })),
  })
  const [sens, setSens] = useState(saved.current.sens || 1)
  const [result, setResult] = useState(null)
  const [note, setNote] = useState('')
  const sensRef = useRef(sens)
  sensRef.current = sens
  const noPointer = useMemo(() => window.matchMedia?.('(hover: none)').matches, [])

  const hudRef = useRef({
    hitmarker: null,
    dmgLayer: null,
    killFeed: null,
  })

  useEffect(() => {
    const host = mountRef.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      setNote('WebGL is not available in this browser, so Astra Strike cannot run here.')
      return undefined
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = false
    host.appendChild(renderer.domElement)
    const canvas = renderer.domElement

    // -----------------------------------------------------------------
    // Scene
    // -----------------------------------------------------------------
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x060911)
    scene.fog = new THREE.FogExp2(0x060911, 0.018)

    const baseFov = 76
    const camera = new THREE.PerspectiveCamera(baseFov, 16 / 9, 0.1, 120)
    camera.rotation.order = 'YXZ'
    camera.position.set(0, 1.6, 24)
    scene.add(camera)

    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0b1220, 1.15))
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 0.95)
    keyLight.position.set(12, 24, 10)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0x2563eb, 0.55)
    rimLight.position.set(-16, 12, -14)
    scene.add(rimLight)

    const cyanLightA = new THREE.PointLight(0x00d4ff, 3.4, 26)
    cyanLightA.position.set(-26, 6, -26)
    scene.add(cyanLightA)
    const cyanLightB = new THREE.PointLight(0x00d4ff, 3.4, 26)
    cyanLightB.position.set(26, 6, 26)
    scene.add(cyanLightB)

    const rotatingRim = new THREE.PointLight(0x2563eb, 2.6, 32)
    rotatingRim.position.set(0, 12, 0)
    scene.add(rotatingRim)

    const warmAccent = new THREE.PointLight(0xffb45a, 1.4, 24)
    warmAccent.position.set(0, 8, 0)
    scene.add(warmAccent)

    // -----------------------------------------------------------------
    // Floor & arena
    // -----------------------------------------------------------------
    const solids = []
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2, ARENA * 2),
      new THREE.MeshStandardMaterial({ color: 0x050912, roughness: 0.9, metalness: 0.2 }),
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)

    const grid = new THREE.GridHelper(ARENA * 2, 30, 0x00d4ff, 0x0d1c2c)
    grid.position.y = 0.015
    scene.add(grid)

    // Soft center glow ring under the platform
    const centerGlowGeo = new THREE.RingGeometry(6, 6.4, 48)
    const centerGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00d4ff,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
    })
    const centerGlow = new THREE.Mesh(centerGlowGeo, centerGlowMat)
    centerGlow.rotation.x = -Math.PI / 2
    centerGlow.position.set(PLATFORM.x, 0.02, PLATFORM.z)
    scene.add(centerGlow)

    // Perimeter light strips
    const stripMat = new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.55 })
    const stripGeoH = new THREE.BoxGeometry(ARENA * 2 - 2, 0.04, 0.14)
    const stripGeoV = new THREE.BoxGeometry(0.14, 0.04, ARENA * 2 - 2)
    const sN = new THREE.Mesh(stripGeoH, stripMat); sN.position.set(0, 0.03, -ARENA + 0.7); scene.add(sN)
    const sS = new THREE.Mesh(stripGeoH, stripMat); sS.position.set(0, 0.03, ARENA - 0.7); scene.add(sS)
    const sW = new THREE.Mesh(stripGeoV, stripMat); sW.position.set(-ARENA + 0.7, 0.03, 0); scene.add(sW)
    const sE = new THREE.Mesh(stripGeoV, stripMat); sE.position.set(ARENA - 0.7, 0.03, 0); scene.add(sE)

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0c1526,
      emissive: 0x06192b,
      roughness: 0.55,
      metalness: 0.35,
    })
    const coverMatA = new THREE.MeshStandardMaterial({
      color: 0x0e1726,
      emissive: 0x071a2e,
      roughness: 0.6,
      metalness: 0.3,
    })
    const coverMatB = new THREE.MeshStandardMaterial({
      color: 0x101a2c,
      emissive: 0x081e34,
      roughness: 0.65,
      metalness: 0.25,
    })
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.65 })
    const accentBandMat = new THREE.MeshBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.45 })

    const addBox = (cx, cz, w, h, d, mat, withAccent = false) => {
      const geo = new THREE.BoxGeometry(w, h, d)
      const m = new THREE.Mesh(geo, mat)
      m.position.set(cx, h / 2, cz)
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat)
      m.add(edges)
      if (withAccent && h > 2) {
        const bandGeo = new THREE.BoxGeometry(w + 0.02, 0.08, d + 0.02)
        const band = new THREE.Mesh(bandGeo, accentBandMat)
        band.position.y = h / 2 - 0.15
        m.add(band)
      }
      scene.add(m)
      solids.push(m)
      return m
    }

    const L = ARENA * 2
    addBox(0, -ARENA, L, 5.5, 1, wallMat)
    addBox(0, ARENA, L, 5.5, 1, wallMat)
    addBox(-ARENA, 0, 1, 5.5, L, wallMat)
    addBox(ARENA, 0, 1, 5.5, L, wallMat)
    BOXES.forEach(([cx, cz, w, h, d], i) => {
      addBox(cx, cz, w, h, d, i % 2 === 0 ? coverMatA : coverMatB, true)
    })

    // Beacon pillars
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x04182b,
      roughness: 0.45,
      metalness: 0.6,
    })
    const capMat = new THREE.MeshBasicMaterial({ color: 0x00d4ff })
    PILLARS.forEach(([cx, cz, w]) => {
      const h = 9
      const geo = new THREE.BoxGeometry(w, h, w)
      const m = new THREE.Mesh(geo, pillarMat)
      m.position.set(cx, h / 2, cz)
      scene.add(m)
      solids.push(m)
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.15, 0.18, w * 1.15), capMat)
      cap.position.set(cx, h + 0.1, cz)
      scene.add(cap)
      const ringGeo = new THREE.RingGeometry(w * 0.9, w * 1.1, 24)
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x00d4ff,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
      })
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.rotation.x = -Math.PI / 2
      ring.position.set(cx, 0.03, cz)
      scene.add(ring)
    })

    // Central raised platform
    const platformMat = new THREE.MeshStandardMaterial({
      color: 0x0b1626,
      emissive: 0x082138,
      roughness: 0.5,
      metalness: 0.5,
    })
    const platformGeo = new THREE.CylinderGeometry(PLATFORM.r, PLATFORM.r, PLATFORM.h, 32)
    const platform = new THREE.Mesh(platformGeo, platformMat)
    platform.position.set(PLATFORM.x, PLATFORM.h / 2, PLATFORM.z)
    scene.add(platform)

    const platformRingGeo = new THREE.RingGeometry(PLATFORM.r - 0.1, PLATFORM.r, 48)
    const platformRingMat = new THREE.MeshBasicMaterial({ color: 0x00d4ff, side: THREE.DoubleSide })
    const platformRing = new THREE.Mesh(platformRingGeo, platformRingMat)
    platformRing.rotation.x = -Math.PI / 2
    platformRing.position.set(PLATFORM.x, PLATFORM.h + 0.01, PLATFORM.z)
    scene.add(platformRing)

    const platformSpot = new THREE.PointLight(0x00d4ff, 1.8, 8)
    platformSpot.position.set(PLATFORM.x, PLATFORM.h + 2.2, PLATFORM.z)
    scene.add(platformSpot)

    // -----------------------------------------------------------------
    // Viewmodels — one per weapon. Higher-detail geometry.
    // -----------------------------------------------------------------
    const matReceiver = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.32 })
    const matReceiverDark = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.45 })
    const matBarrel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.92, roughness: 0.22 })
    const matBarrelDark = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 })
    const matAccent = new THREE.MeshBasicMaterial({ color: 0x00d4ff })
    const matAccentSoft = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75 })
    const matWood = new THREE.MeshStandardMaterial({ color: 0x4b2e1e, metalness: 0.15, roughness: 0.7 })

    function buildCarbine() {
      const g = new THREE.Group()
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.108, 0.34), matReceiver)
      receiver.position.set(0, 0, -0.02)
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.028, 0.36), matReceiverDark)
      upper.position.set(0, 0.05, -0.02)
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.082, 0.30), matReceiverDark)
      handguard.position.set(0, 0.006, -0.32)
      const handguardRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.30), matBarrelDark)
      handguardRail.position.set(0, 0.055, -0.32)
      const handguardVents = new THREE.Group()
      for (let i = 0; i < 5; i++) {
        const v = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.014), matReceiverDark)
        v.position.set(0, 0.006, -0.22 - i * 0.05)
        handguardVents.add(v)
      }
      const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), matBarrelDark)
      gasBlock.position.set(0, 0.02, -0.46)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 12), matBarrel)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(0, 0.01, -0.55)
      const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.042, 0.06), matBarrelDark)
      muzzle.position.set(0, 0.01, -0.67)
      const muzzlePort = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.02), matBarrel)
      muzzlePort.position.set(0.015, 0.01, -0.66)
      const muzzlePort2 = muzzlePort.clone()
      muzzlePort2.position.x = -0.015
      const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.026, 0.12), matReceiverDark)
      opticBase.position.set(0, 0.075, -0.03)
      const opticHood = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.055, 12), matReceiverDark)
      opticHood.rotation.x = Math.PI / 2
      opticHood.position.set(0, 0.105, -0.06)
      const opticLens = new THREE.Mesh(new THREE.CircleGeometry(0.024, 16), matAccentSoft)
      opticLens.position.set(0, 0.105, -0.088)
      const lensFwd = new THREE.Mesh(new THREE.CircleGeometry(0.024, 16), matAccentSoft)
      lensFwd.rotation.y = Math.PI
      lensFwd.position.set(0, 0.105, -0.032)
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.16, 0.088), matReceiverDark)
      mag.position.set(0, -0.105, -0.14)
      mag.rotation.x = 0.18
      const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.096), matBarrelDark)
      magBase.position.set(0, -0.185, -0.153)
      magBase.rotation.x = 0.18
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.05), matReceiverDark)
      grip.position.set(0, -0.11, 0.06)
      grip.rotation.x = -0.3
      const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.024), matAccent)
      trigger.position.set(0, -0.048, 0.0)
      const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), matReceiverDark)
      foregrip.position.set(0, -0.062, -0.30)
      foregrip.rotation.x = -0.15
      const stockTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 10), matBarrelDark)
      stockTube.rotation.x = Math.PI / 2
      stockTube.position.set(0, -0.012, 0.24)
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.11, 0.16), matReceiverDark)
      stock.position.set(0, -0.018, 0.32)
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.012, 0.24), matAccent)
      rail.position.set(0, 0.045, -0.32)
      g.add(
        receiver, upper, handguard, handguardRail, handguardVents,
        gasBlock, barrel, muzzle, muzzlePort, muzzlePort2,
        opticBase, opticHood, opticLens, lensFwd,
        mag, magBase, grip, trigger, foregrip, stockTube, stock, rail,
      )
      g.userData.muzzleLocal = new THREE.Vector3(0, 0.01, -0.70)
      return g
    }

    function buildSniper() {
      const g = new THREE.Group()
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.115, 0.44), matReceiver)
      const receiverTop = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.03, 0.42), matReceiverDark)
      receiverTop.position.set(0, 0.062, 0)
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.084, 0.4), matReceiverDark)
      handguard.position.set(0, 0.005, -0.44)
      const handguardRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.4), matBarrelDark)
      handguardRail.position.set(0, 0.052, -0.44)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 12), matBarrel)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(0, 0.012, -0.82)
      // Fluting on barrel (three thin strips)
      const flutes = []
      for (let i = 0; i < 3; i++) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.48), matBarrelDark)
        const a = (i / 3) * Math.PI * 2
        f.position.set(Math.cos(a) * 0.012, 0.012 + Math.sin(a) * 0.012, -0.82)
        flutes.push(f)
      }
      const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.09, 12), matBarrelDark)
      brake.rotation.x = Math.PI / 2
      brake.position.set(0, 0.012, -1.06)
      const brakePort = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.02), matAccent)
      brakePort.position.set(0, 0.02, -1.04)
      // Scope
      const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.18), matReceiverDark)
      scopeBase.position.set(0, 0.09, -0.06)
      const scopeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.32, 16), matReceiverDark)
      scopeBody.rotation.x = Math.PI / 2
      scopeBody.position.set(0, 0.12, -0.06)
      const objective = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.036, 0.08, 16), matReceiverDark)
      objective.rotation.x = Math.PI / 2
      objective.position.set(0, 0.12, -0.22)
      const objectiveLens = new THREE.Mesh(new THREE.CircleGeometry(0.038, 20), matAccentSoft)
      objectiveLens.position.set(0, 0.12, -0.262)
      const ocular = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.06, 16), matReceiverDark)
      ocular.rotation.x = Math.PI / 2
      ocular.position.set(0, 0.12, 0.10)
      const ocularLens = new THREE.Mesh(new THREE.CircleGeometry(0.026, 20), matAccentSoft)
      ocularLens.rotation.y = Math.PI
      ocularLens.position.set(0, 0.12, 0.132)
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 8), matAccent)
      turret.position.set(0, 0.155, -0.06)
      const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), matAccent)
      turretSide.rotation.z = Math.PI / 2
      turretSide.position.set(0.05, 0.12, -0.06)
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.082), matReceiverDark)
      mag.position.set(0, -0.1, -0.14)
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.055), matReceiverDark)
      grip.position.set(0, -0.12, 0.06)
      grip.rotation.x = -0.28
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.12, 0.3), matReceiverDark)
      stock.position.set(0, -0.02, 0.34)
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 0.16), matWood)
      cheek.position.set(0, 0.056, 0.28)
      const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.13, 0.02), matBarrelDark)
      buttPad.position.set(0, -0.02, 0.49)
      const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), matBarrelDark)
      bipodL.rotation.z = 0.5
      bipodL.position.set(-0.05, -0.07, -0.66)
      const bipodR = bipodL.clone(); bipodR.rotation.z = -0.5; bipodR.position.x = 0.05
      g.add(
        receiver, receiverTop, handguard, handguardRail, barrel, ...flutes,
        brake, brakePort, scopeBase, scopeBody, objective, objectiveLens,
        ocular, ocularLens, turret, turretSide, mag, grip, stock, cheek, buttPad, bipodL, bipodR,
      )
      g.userData.muzzleLocal = new THREE.Vector3(0, 0.012, -1.11)
      return g
    }

    function buildSmg() {
      const g = new THREE.Group()
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.094, 0.26), matReceiver)
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.024, 0.28), matReceiverDark)
      upper.position.set(0, 0.045, 0)
      // Top vents
      const vents = new THREE.Group()
      for (let i = 0; i < 4; i++) {
        const v = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.014), matBarrelDark)
        v.position.set(0, 0.058, 0.04 - i * 0.035)
        vents.add(v)
      }
      const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.072, 0.18), matReceiverDark)
      handguard.position.set(0, 0.005, -0.22)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10), matBarrel)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(0, 0.01, -0.38)
      const flashHider = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.05, 10), matBarrelDark)
      flashHider.rotation.x = Math.PI / 2
      flashHider.position.set(0, 0.01, -0.47)
      const flashPorts = new THREE.Group()
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.014), matAccent)
        const a = (i / 4) * Math.PI * 2
        p.position.set(Math.cos(a) * 0.014, 0.01 + Math.sin(a) * 0.014, -0.47)
        flashPorts.add(p)
      }
      const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.08), matReceiverDark)
      opticBase.position.set(0, 0.06, -0.04)
      const opticHood = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 12), matReceiverDark)
      opticHood.rotation.x = Math.PI / 2
      opticHood.position.set(0, 0.086, -0.055)
      const opticLens = new THREE.Mesh(new THREE.CircleGeometry(0.02, 14), matAccentSoft)
      opticLens.position.set(0, 0.086, -0.08)
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.22, 0.072), matReceiverDark)
      mag.position.set(0, -0.14, -0.11)
      mag.rotation.x = 0.08
      const magCurve = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.078), matBarrelDark)
      magCurve.position.set(0, -0.255, -0.09)
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.1, 0.05), matReceiverDark)
      grip.position.set(0, -0.09, 0.06)
      grip.rotation.x = -0.28
      const foregrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.075, 0.028), matReceiverDark)
      foregrip.position.set(0, -0.06, -0.26)
      foregrip.rotation.x = -0.12
      const wireL = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), matBarrelDark)
      wireL.rotation.x = Math.PI / 2
      wireL.position.set(-0.02, -0.005, 0.22)
      const wireR = wireL.clone(); wireR.position.x = 0.02
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.03), matBarrelDark)
      butt.position.set(0, 0, 0.32)
      g.add(
        receiver, upper, vents, handguard, barrel, flashHider, flashPorts,
        opticBase, opticHood, opticLens, mag, magCurve, grip, foregrip, wireL, wireR, butt,
      )
      g.userData.muzzleLocal = new THREE.Vector3(0, 0.01, -0.5)
      return g
    }

    function buildShotgun() {
      const g = new THREE.Group()
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.112, 0.34), matReceiver)
      const receiverTop = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.02, 0.34), matReceiverDark)
      receiverTop.position.set(0, 0.062, 0)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.5, 14), matBarrel)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(0, 0.024, -0.52)
      const barrelHeat = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 14), matBarrelDark)
      barrelHeat.rotation.x = Math.PI / 2
      barrelHeat.position.set(0, 0.024, -0.32)
      const barrelHeatVents = new THREE.Group()
      for (let i = 0; i < 6; i++) {
        const v = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 0.008), matAccent)
        const a = (i / 6) * Math.PI * 2
        v.position.set(Math.cos(a) * 0.033, 0.024 + Math.sin(a) * 0.033, -0.32)
        barrelHeatVents.add(v)
      }
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.42, 12), matBarrelDark)
      tube.rotation.x = Math.PI / 2
      tube.position.set(0, -0.038, -0.5)
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.065, 0.18), matReceiverDark)
      pump.position.set(0, -0.04, -0.36)
      const pumpRidges = new THREE.Group()
      for (let i = 0; i < 5; i++) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.008, 0.01), matBarrelDark)
        r.position.set(0, -0.04, -0.44 + i * 0.04)
        pumpRidges.add(r)
      }
      const bead = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.016), matAccent)
      bead.position.set(0, 0.068, -0.76)
      const ghostRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 6, 12), matAccent)
      ghostRing.position.set(0, 0.062, 0.02)
      ghostRing.rotation.x = Math.PI / 2
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.14, 0.28), matWood)
      stock.position.set(0, -0.02, 0.3)
      const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.15, 0.02), matBarrelDark)
      stockPad.position.set(0, -0.02, 0.45)
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.1, 0.055), matReceiverDark)
      grip.position.set(0, -0.09, 0.06)
      grip.rotation.x = -0.28
      g.add(
        receiver, receiverTop, barrel, barrelHeat, barrelHeatVents, tube, pump, pumpRidges,
        bead, ghostRing, stock, stockPad, grip,
      )
      g.userData.muzzleLocal = new THREE.Vector3(0, 0.024, -0.78)
      return g
    }

    const viewmodels = [buildCarbine(), buildSniper(), buildSmg(), buildShotgun()]
    viewmodels.forEach((v, i) => {
      v.position.set(0.24, -0.22, -0.44)
      v.visible = i === 0
      camera.add(v)
    })
    // Equip-anim bookkeeping
    let equipAnim = 1

    const flash = new THREE.PointLight(0x38bdf8, 0, 8)
    flash.position.set(0.24, -0.12, -1.05)
    camera.add(flash)

    // -----------------------------------------------------------------
    // Shared enemy materials/geometry
    // -----------------------------------------------------------------
    const shared = {
      skin: new THREE.MeshStandardMaterial({ color: 0xd99b78, emissive: 0x1a0c06, roughness: 0.65 }),
      visor: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      shadow: new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.45, depthWrite: false }),
      spark: new THREE.MeshBasicMaterial({ color: 0x7dd3fc }),
      tracerPlayer: new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }),
      tracerEnemy: new THREE.LineBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.75 }),
      laser: new THREE.LineBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.9 }),
    }

    const geoHead = new THREE.BoxGeometry(0.36, 0.38, 0.36)
    const geoHelmet = new THREE.BoxGeometry(0.4, 0.16, 0.4)
    const geoVisor = new THREE.BoxGeometry(0.34, 0.09, 0.05)
    const geoTorso = new THREE.BoxGeometry(0.66, 0.72, 0.36)
    const geoChest = new THREE.BoxGeometry(0.7, 0.42, 0.4)
    const geoPack = new THREE.BoxGeometry(0.42, 0.46, 0.16)
    const geoShoulder = new THREE.BoxGeometry(0.24, 0.18, 0.28)
    const geoArm = new THREE.BoxGeometry(0.18, 0.62, 0.18)
    const geoLeg = new THREE.BoxGeometry(0.22, 0.72, 0.24)
    const geoBotGun = new THREE.BoxGeometry(0.08, 0.09, 0.42)
    const geoShadow = new THREE.CircleGeometry(0.56, 16)
    geoShadow.rotateX(-Math.PI / 2)

    const geoSpark = new THREE.SphereGeometry(0.075, 6, 6)
    const ray = new THREE.Raycaster()
    const losRay = new THREE.Raycaster()
    const center = new THREE.Vector2(0, 0)
    const fx = []

    // -----------------------------------------------------------------
    // Game state
    // -----------------------------------------------------------------
    const G = {
      state: 'menu',
      t: 0,
      hp: 100,
      stamina: 100,
      wave: 1,
      score: 0,
      kills: 0,
      headshots: 0,
      enemies: [],
      toSpawn: 0,
      spawnT: 0,
      nextWaveAt: 0,
      bannerUntil: 0,
      banner: '',
      swapBannerUntil: 0,
      swapBanner: '',

      yaw: 0,
      pitch: 0,
      px: 0,
      pz: 24,
      py: 0,
      vy: 0,
      grounded: true,
      groundY: 0,
      coyote: 0,
      jumpBuffer: 0,

      crouchHeld: false,
      aimHeld: false,
      slideTimer: 0,
      slideCooldown: 0,
      slideVx: 0,
      slideVz: 0,
      rollTilt: 0,

      weaponIdx: 0,
      loaded: WEAPONS.map((w) => w.mag),
      reserve: WEAPONS.map((w) => w.mag * 6),
      reloadStart: 0,
      reloadEnd: 0,
      reloadWeapon: -1,
      lastShotAt: -1,
      recoil: 0,
      aimFactor: 0,
      scopeFactor: 0,
      fireQueued: false,

      shake: 0,
      hitFlinch: 0,
      landDip: 0,
      muzzleFlashT: 0,
      hitPulse: 0,

      keys: {},
      mouseDown: false,
      hudT: 0,
    }

    const waveCount = (w) => Math.min(18, 3 + w * 2)

    const setBanner = (text, secs) => {
      G.banner = text
      G.bannerUntil = G.t + secs
    }
    const setSwapBanner = (text, secs) => {
      G.swapBanner = text
      G.swapBannerUntil = G.t + secs
    }

    function addTracer(startVec, endVec, isEnemy = false) {
      const geo = new THREE.BufferGeometry().setFromPoints([startVec.clone(), endVec.clone()])
      const mat = isEnemy ? shared.tracerEnemy : shared.tracerPlayer
      const line = new THREE.Line(geo, mat)
      scene.add(line)
      fx.push({ m: line, life: 0.08, isLine: true })
    }

    function spawnSpark(point, color = 0x7dd3fc) {
      const m = new THREE.Mesh(geoSpark, shared.spark)
      m.position.copy(point)
      scene.add(m)
      fx.push({ m, life: 0.15 })
      const l = new THREE.PointLight(color, 1.8, 4)
      l.position.copy(point)
      scene.add(l)
      fx.push({ m: l, life: 0.08, isLight: true })
    }

    function makeEnemy(typeKey) {
      const type = ENEMY_TYPES[typeKey]
      const group = new THREE.Group()
      group.scale.setScalar(type.scale)
      const hitParts = []
      const skinParts = []
      const armorParts = []

      const matSuit = new THREE.MeshStandardMaterial({
        color: type.color,
        emissive: 0x070d19,
        roughness: 0.55,
        metalness: 0.25,
      })
      const matArmor = new THREE.MeshStandardMaterial({
        color: type.armor,
        emissive: 0x000000,
        roughness: 0.42,
        metalness: 0.45,
      })
      const matAccent = new THREE.MeshStandardMaterial({
        color: type.accent,
        emissive: 0x000000,
        roughness: 0.4,
        metalness: 0.2,
      })
      const matFlash = new THREE.MeshBasicMaterial({ color: 0xffffff })

      const register = (mesh, part, isSkin = false) => {
        mesh.userData = { part }
        hitParts.push(mesh)
        if (isSkin) skinParts.push(mesh)
      }

      const leftLegPivot = new THREE.Group()
      leftLegPivot.position.set(-0.17, 0.72, 0)
      const leftLeg = new THREE.Mesh(geoLeg, matSuit)
      leftLeg.position.y = -0.36
      leftLegPivot.add(leftLeg)
      register(leftLeg, 'body')

      const rightLegPivot = new THREE.Group()
      rightLegPivot.position.set(0.17, 0.72, 0)
      const rightLeg = new THREE.Mesh(geoLeg, matSuit)
      rightLeg.position.y = -0.36
      rightLegPivot.add(rightLeg)
      register(rightLeg, 'body')

      const torsoGroup = new THREE.Group()
      torsoGroup.position.set(0, 0.72, 0)
      const torso = new THREE.Mesh(geoTorso, matSuit)
      torso.position.y = 0.36
      torsoGroup.add(torso)
      register(torso, 'body')

      const chest = new THREE.Mesh(geoChest, matArmor)
      chest.position.set(0, 0.44, 0.02)
      torsoGroup.add(chest)
      register(chest, 'body')
      armorParts.push(chest)

      const pack = new THREE.Mesh(geoPack, matSuit)
      pack.position.set(0, 0.42, -0.24)
      torsoGroup.add(pack)
      register(pack, 'body')

      const headGroup = new THREE.Group()
      headGroup.position.set(0, 0.76, 0)
      const head = new THREE.Mesh(geoHead, shared.skin)
      head.position.y = 0.19
      headGroup.add(head)
      register(head, 'head', true)

      const helmet = new THREE.Mesh(geoHelmet, matArmor)
      helmet.position.set(0, 0.34, 0)
      headGroup.add(helmet)
      register(helmet, 'head')
      armorParts.push(helmet)

      const visorMat = typeKey === 'marksman'
        ? new THREE.MeshBasicMaterial({ color: 0xff4d6d })
        : shared.visor
      const visor = new THREE.Mesh(geoVisor, visorMat)
      visor.position.set(0, 0.21, 0.18)
      headGroup.add(visor)
      register(visor, 'head')

      torsoGroup.add(headGroup)

      const leftArmPivot = new THREE.Group()
      leftArmPivot.position.set(-0.44, 0.64, 0)
      const leftShoulder = new THREE.Mesh(geoShoulder, matAccent)
      leftShoulder.position.y = -0.05
      const leftArm = new THREE.Mesh(geoArm, shared.skin)
      leftArm.position.y = -0.28
      leftArmPivot.add(leftShoulder, leftArm)
      register(leftArm, 'body', true)

      const rightArmPivot = new THREE.Group()
      rightArmPivot.position.set(0.44, 0.64, 0)
      const rightShoulder = new THREE.Mesh(geoShoulder, matAccent)
      rightShoulder.position.y = -0.05
      const rightArm = new THREE.Mesh(geoArm, shared.skin)
      rightArm.position.set(0, -0.24, 0.1)
      rightArm.rotation.x = -1.15
      const botGun = new THREE.Mesh(geoBotGun, matSuit)
      botGun.position.set(0, -0.44, 0.28)
      rightArmPivot.add(rightShoulder, rightArm, botGun)
      register(rightArm, 'body', true)

      torsoGroup.add(leftArmPivot, rightArmPivot)

      const shadow = new THREE.Mesh(geoShadow, shared.shadow)
      shadow.position.y = 0.02

      group.add(leftLegPivot, rightLegPivot, torsoGroup, shadow)

      let laser = null
      if (typeKey === 'marksman') {
        const laserGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()])
        laser = new THREE.Line(laserGeo, shared.laser)
        laser.visible = false
        scene.add(laser)
      }

      let telegraph = null
      if (typeKey === 'rusher' || typeKey === 'heavy') {
        const tGeo = new THREE.SphereGeometry(0.9, 8, 6)
        const tMat = new THREE.MeshBasicMaterial({
          color: typeKey === 'rusher' ? 0xff4d6d : 0xf59e0b,
          wireframe: true,
          transparent: true,
          opacity: 0,
        })
        telegraph = new THREE.Mesh(tGeo, tMat)
        telegraph.position.y = 0.9
        group.add(telegraph)
      }

      return {
        group,
        typeKey,
        type,
        parts: hitParts,
        skinParts,
        armorParts,
        mats: { suit: matSuit, armor: matArmor, accent: matAccent, flash: matFlash },
        leftLegPivot,
        rightLegPivot,
        leftArmPivot,
        rightArmPivot,
        torsoGroup,
        headGroup,
        shadow,
        laser,
        telegraph,
      }
    }

    function pickEnemyType(wave) {
      const r = Math.random()
      if (wave <= 2) return 'grunt'
      if (wave === 3) return r < 0.6 ? 'grunt' : 'rusher'
      if (wave === 4 || wave === 5) {
        if (r < 0.5) return 'grunt'
        if (r < 0.8) return 'rusher'
        return 'marksman'
      }
      if (wave === 6 || wave === 7) {
        if (r < 0.35) return 'grunt'
        if (r < 0.6) return 'rusher'
        if (r < 0.85) return 'marksman'
        return 'heavy'
      }
      if (r < 0.28) return 'grunt'
      if (r < 0.52) return 'rusher'
      if (r < 0.78) return 'marksman'
      return 'heavy'
    }

    function spawnEnemy() {
      for (let i = 0; i < 45; i++) {
        const x = (Math.random() * 2 - 1) * (ARENA - 3)
        const z = (Math.random() * 2 - 1) * (ARENA - 3)
        if (blockedXZ(x, z, 0.75) || Math.hypot(x - G.px, z - G.pz) < 14) continue
        const typeKey = pickEnemyType(G.wave)
        const rig = makeEnemy(typeKey)
        rig.group.position.set(x, groundHeight(x, z), z)
        const t = rig.type
        const elite = G.wave >= 8 && Math.random() < 0.18
        const baseHp = t.hp * (1 + Math.min(1.2, (G.wave - 1) * 0.09)) * (elite ? 1.35 : 1)
        const e = {
          ...rig,
          hp: baseHp,
          maxHp: baseHp,
          speed: t.speed * (elite ? 1.15 : 1),
          damage: t.damage + Math.floor(G.wave / 3),
          elite,
          tactic: 'advance',
          tacticT: 1.0 + Math.random() * 1.5,
          cool: 0.6 + Math.random() * 0.8,
          burstLeft: 0,
          strafe: Math.random() < 0.5 ? 1 : -1,
          strafeT: 0.8 + Math.random() * 1.4,
          flankSign: Math.random() < 0.5 ? 1 : -1,
          stridePhase: Math.random() * Math.PI * 2,
          hitFlash: 0,
          flashing: false,
          stunnedT: 0,
          telegraphT: 0,
          attackCooldown: 0,
          coverGoal: null,
          coverHold: 0,
          lastDamagedAt: -99,
          windupAt: 0,
          fireAnim: 0,
        }
        e.parts.forEach((p) => { p.userData.enemy = e })
        scene.add(e.group)
        G.enemies.push(e)
        return
      }
    }

    // -----------------------------------------------------------------
    // Player weapon + input helpers
    // -----------------------------------------------------------------
    function currentWeapon() {
      return WEAPONS[G.weaponIdx]
    }

    function startReload() {
      const w = currentWeapon()
      if (G.reloadEnd) return
      if (G.loaded[G.weaponIdx] >= w.mag) return
      if (G.reserve[G.weaponIdx] <= 0) return
      G.reloadWeapon = G.weaponIdx
      G.reloadStart = G.t
      G.reloadEnd = G.t + w.reload
      sfx(300, 0.15, 'triangle', 0.03)
    }

    function finishReload() {
      const idx = G.reloadWeapon
      if (idx < 0) return
      const w = WEAPONS[idx]
      const need = w.mag - G.loaded[idx]
      const take = Math.min(need, G.reserve[idx])
      G.loaded[idx] += take
      G.reserve[idx] -= take
      G.reloadEnd = 0
      G.reloadStart = 0
      G.reloadWeapon = -1
      sfx(360, 0.08, 'triangle', 0.025)
    }

    function swapWeapon(idx) {
      if (idx === G.weaponIdx) return
      if (G.reloadEnd) {
        G.reloadEnd = 0
        G.reloadStart = 0
        G.reloadWeapon = -1
      }
      G.weaponIdx = idx
      G.aimFactor = 0
      G.scopeFactor = 0
      G.recoil = 0
      equipAnim = 0
      viewmodels.forEach((v, i) => { v.visible = i === idx })
      setSwapBanner(`${idx + 1} · ${WEAPONS[idx].name}`, 1.4)
      sfx(520, 0.05, 'triangle', 0.02)
    }

    function muzzleWorldPos() {
      const v = viewmodels[G.weaponIdx]
      const local = v.userData.muzzleLocal || new THREE.Vector3(0, 0, -0.6)
      return local.clone().applyMatrix4(v.matrixWorld)
    }

    function tryFire() {
      if (G.reloadEnd) return
      const w = currentWeapon()
      if (G.loaded[G.weaponIdx] <= 0) {
        startReload()
        return
      }
      if (G.t - G.lastShotAt < w.fireInterval) return
      G.loaded[G.weaponIdx] -= 1
      G.lastShotAt = G.t
      G.fireQueued = false

      const adsScale = 1 - 0.4 * G.aimFactor
      G.recoil = Math.min(G.recoil + w.recoil * adsScale, w.recoilMax)
      G.shake = Math.min(0.08, G.shake + 0.02 + w.recoil * 0.5)
      G.muzzleFlashT = 0.06

      flash.color.setHex(w.muzzle)
      flash.intensity = w.id === 'sniper' ? 3.4 : w.id === 'shotgun' ? 3.0 : 2.4
      sfx(w.audio.freq, w.audio.dur, w.audio.type, w.audio.vol)

      ray.setFromCamera(center, camera)
      const spread =
        G.aimFactor > 0.6 ? w.spreadAds : G.crouchHeld ? w.spreadCrouch : w.spreadHip
      const spreadMul = G.slideTimer > 0 ? 1.6 : 1

      const targets = [...solids, ...G.enemies.flatMap((e) => e.parts)]
      const muzzlePos = muzzleWorldPos()

      for (let p = 0; p < w.pellets; p++) {
        const dir = ray.ray.direction.clone()
        dir.x += (Math.random() - 0.5) * spread * spreadMul
        dir.y += (Math.random() - 0.5) * spread * spreadMul
        dir.z += (Math.random() - 0.5) * spread * spreadMul
        dir.normalize()
        const localRay = new THREE.Raycaster(ray.ray.origin.clone(), dir, 0.1, 90)
        const hit = localRay.intersectObjects(targets, false)[0]
        const endPos = hit ? hit.point : ray.ray.origin.clone().addScaledVector(dir, 70)
        addTracer(muzzlePos, endPos, false)

        if (hit) {
          const ud = hit.object.userData
          if (ud.enemy) {
            const head = ud.part === 'head'
            const dmg = w.damage * (head ? w.headMult : 1)
            damageEnemy(ud.enemy, dmg, head, hit.point)
          } else {
            spawnSpark(hit.point)
          }
        }
      }
      if (G.loaded[G.weaponIdx] <= 0) startReload()
    }

    // -----------------------------------------------------------------
    // Damage / kill / HUD plumbing
    // -----------------------------------------------------------------
    function damageEnemy(e, amount, head, point) {
      e.hp -= amount
      e.hitFlash = 0.12
      const base = e.type.scale || 1
      e.group.scale.setScalar(base * 1.05)
      spawnSpark(point, head ? 0xff4d6d : 0x7dd3fc)

      if (hitEl.current) {
        hitEl.current.style.opacity = '1'
        hitEl.current.dataset.head = head ? '1' : '0'
        hitEl.current.dataset.kill = e.hp <= 0 ? '1' : '0'
      }
      spawnDamageNumber(point, Math.round(amount), head)
      sfx(head ? 920 : 620, 0.06, 'triangle', 0.04, 0.06)

      e.lastDamagedAt = G.t
      if (e.hp <= 0) killEnemy(e, head)
    }

    function killEnemy(e, head) {
      scene.remove(e.group)
      if (e.laser) {
        scene.remove(e.laser)
        e.laser.geometry.dispose()
      }
      G.enemies = G.enemies.filter((x) => x !== e)
      G.kills += 1
      G.score += e.type.score + (head ? 60 : 0) + (e.elite ? 80 : 0)
      if (head) G.headshots += 1
      sfx(140, 0.25, 'sawtooth', 0.05)
      pushKillFeed(`${e.elite ? 'Elite ' : ''}${e.type.label}${head ? ' · HEADSHOT' : ''}`)
    }

    function hurtPlayer(d) {
      G.hp -= d
      G.hitFlinch = 0.25
      G.shake = Math.min(0.12, G.shake + 0.04)
      G.hitPulse = 1
      if (hurtEl.current) hurtEl.current.style.opacity = '0.65'
      sfx(110, 0.15, 'sawtooth', 0.05)
      if (G.hp <= 0) gameOver()
    }

    function spawnDamageNumber(point, dmg, head) {
      const layer = hudRef.current.dmgLayer
      if (!layer) return
      const v = point.clone().project(camera)
      if (v.z > 1) return
      const el = document.createElement('div')
      el.className = `dmg-num ${head ? 'head' : ''}`
      el.textContent = String(dmg)
      el.style.left = `${(v.x * 0.5 + 0.5) * 100}%`
      el.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`
      layer.appendChild(el)
      setTimeout(() => el.remove(), 700)
    }

    function pushKillFeed(text) {
      const feed = hudRef.current.killFeed
      if (!feed) return
      const el = document.createElement('div')
      el.className = 'kill-feed-item'
      el.textContent = text
      feed.appendChild(el)
      while (feed.children.length > 5) feed.removeChild(feed.firstChild)
      setTimeout(() => el.remove(), 4000)
    }

    function gameOver() {
      if (G.state === 'over') return
      G.state = 'over'
      G.mouseDown = false
      G.aimHeld = false
      document.exitPointerLock?.()
      const score = Math.round(G.score)
      const s = saved.current
      saved.current = {
        kills: s.kills + G.kills,
        headshots: s.headshots + G.headshots,
        bestWave: Math.max(s.bestWave || 0, G.wave),
        sens: sensRef.current,
      }
      api.saveGame(saved.current)
      const newBest = api.submitScore(score)
      setResult({ score, kills: G.kills, headshots: G.headshots, wave: G.wave, newBest })
      setPhase('over')
    }

    // -----------------------------------------------------------------
    // Input
    // -----------------------------------------------------------------
    let lockRetryTimer = 0
    const lock = (attempt = 0) => {
      if (!canvas.requestPointerLock) {
        setNote('Mouse capture is not supported here.')
        return
      }
      try {
        const p = canvas.requestPointerLock()
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            if (attempt < 1) {
              clearTimeout(lockRetryTimer)
              lockRetryTimer = window.setTimeout(() => lock(attempt + 1), 180)
            } else {
              setNote('Could not capture the mouse. Click the button again.')
            }
          })
        }
      } catch {
        if (attempt < 1) {
          clearTimeout(lockRetryTimer)
          lockRetryTimer = window.setTimeout(() => lock(attempt + 1), 180)
        } else {
          setNote('Mouse capture is not supported here.')
        }
      }
    }

    ctl.current = {
      start() {
        setNote('')
        setResult(null)
        resetGame()
        G.state = 'playing'
        setPhase('playing')
        lock()
      },
      resume() {
        setNote('')
        lock()
      },
      swap(idx) {
        swapWeapon(idx)
      },
    }

    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas
      if (locked && G.state === 'paused') {
        G.state = 'playing'
        setPhase('playing')
      } else if (!locked && G.state === 'playing') {
        G.state = 'paused'
        G.keys = {}
        G.mouseDown = false
        G.crouchHeld = false
        G.aimHeld = false
        setPhase('paused')
      }
    }
    const onLockError = () => setNote('Could not capture the mouse. Click the button again.')

    const onMouseMove = (e) => {
      if (document.pointerLockElement !== canvas || G.state !== 'playing') return
      const w = currentWeapon()
      const aimMult = G.aimHeld ? (w.scope ? 0.35 : 0.65) : 1
      const k = 0.0021 * sensRef.current * aimMult
      G.yaw -= e.movementX * k
      G.pitch = clamp(G.pitch - e.movementY * k, -1.45, 1.45)
    }
    const onMouseDown = (e) => {
      if (G.state !== 'playing') return
      if (e.button === 0) {
        G.mouseDown = true
        G.fireQueued = true
      }
      if (e.button === 2) G.aimHeld = true
    }
    const onMouseUp = (e) => {
      if (e.button === 0) G.mouseDown = false
      if (e.button === 2) G.aimHeld = false
    }
    const onWheel = (e) => {
      if (G.state !== 'playing') return
      if (e.deltaY === 0) return
      const dir = e.deltaY > 0 ? 1 : -1
      const next = (G.weaponIdx + dir + WEAPONS.length) % WEAPONS.length
      swapWeapon(next)
      e.preventDefault()
    }
    const onKeyDown = (e) => {
      if (G.state !== 'playing') return
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'ControlLeft', 'KeyQ', 'KeyE'].includes(
          e.code,
        )
      ) {
        e.preventDefault()
      }
      G.keys[e.code] = true
      if (e.code === 'Space') G.jumpBuffer = 0.12
      else if (e.code === 'KeyC' || e.code === 'ControlLeft') G.crouchHeld = true
      else if (e.code === 'KeyQ' || e.code === 'KeyE') G.aimHeld = true
      else if (e.code === 'KeyR') startReload()
      else if (e.code === 'Digit1') swapWeapon(0)
      else if (e.code === 'Digit2') swapWeapon(1)
      else if (e.code === 'Digit3') swapWeapon(2)
      else if (e.code === 'Digit4') swapWeapon(3)
    }
    const onKeyUp = (e) => {
      G.keys[e.code] = false
      if (e.code === 'KeyC' || e.code === 'ControlLeft') G.crouchHeld = false
      if (e.code === 'KeyQ' || e.code === 'KeyE') G.aimHeld = false
      if (e.code === 'Space') {
        if (G.vy > 2.6) G.vy *= 0.45
      }
    }
    const noMenu = (e) => e.preventDefault()

    document.addEventListener('pointerlockchange', onLockChange)
    document.addEventListener('pointerlockerror', onLockError)
    document.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('contextmenu', noMenu)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    // -----------------------------------------------------------------
    // Resize
    // -----------------------------------------------------------------
    let pendingResize = 0
    const applySize = () => {
      const w = host.clientWidth || 0
      const h = host.clientHeight || 0
      if (w > 0 && h > 0) {
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      } else {
        pendingResize = requestAnimationFrame(applySize)
      }
    }
    const resize = () => {
      cancelAnimationFrame(pendingResize)
      pendingResize = requestAnimationFrame(applySize)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    window.addEventListener('astralaunch:resize', resize)
    window.addEventListener('resize', resize)
    resize()

    // -----------------------------------------------------------------
    // Game loop
    // -----------------------------------------------------------------
    const dir = new THREE.Vector3()
    const origin = new THREE.Vector3()
    const target = new THREE.Vector3()
    let last = performance.now()
    let raf = 0

    function resolveHorizontal(dx, dz, radius = 0.42) {
      if (!blockedXZ(G.px + dx, G.pz, radius)) G.px += dx
      if (!blockedXZ(G.px, G.pz + dz, radius)) G.pz += dz
    }

    function stepJumpBufferAndGround(dt) {
      const gy = groundHeight(G.px, G.pz)
      G.groundY = gy
      if (G.py <= gy + 0.0001 && G.vy <= 0) {
        G.py = gy
        G.vy = 0
        if (!G.grounded) {
          G.landDip = 0.09
          sfx(160, 0.06, 'sine', 0.02)
        }
        G.grounded = true
        G.coyote = 0.12
      } else {
        G.grounded = false
        G.coyote = Math.max(0, G.coyote - dt)
      }
      G.jumpBuffer = Math.max(0, G.jumpBuffer - dt)

      if (G.jumpBuffer > 0 && (G.grounded || G.coyote > 0) && G.slideTimer <= 0) {
        G.vy = 7.4
        G.grounded = false
        G.coyote = 0
        G.jumpBuffer = 0
        sfx(220, 0.09, 'sine', 0.03)
      }

      if (!G.grounded || G.py > gy + 0.0001) {
        G.vy -= 19.5 * dt
        G.py += G.vy * dt
        if (G.py < gy) {
          G.py = gy
          G.vy = 0
        }
      }
    }

    function update(dt) {
      G.t += dt
      G.shake = Math.max(0, G.shake - dt * 0.9)
      G.hitFlinch = Math.max(0, G.hitFlinch - dt * 3.2)
      G.landDip = Math.max(0, G.landDip - dt * 3.0)
      G.muzzleFlashT = Math.max(0, G.muzzleFlashT - dt)
      G.hitPulse = Math.max(0, G.hitPulse - dt * 2.4)

      equipAnim = Math.min(1, equipAnim + dt * 5)

      if (G.reloadEnd && G.t >= G.reloadEnd) finishReload()

      const k = G.keys
      const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)
      const s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)
      const moving = !!(f || s)
      const wantsSprint =
        !!(k.ShiftLeft || k.ShiftRight) && moving && !G.crouchHeld && !G.aimHeld && G.slideTimer <= 0 && G.stamina > 3

      G.slideCooldown = Math.max(0, G.slideCooldown - dt)

      const w = currentWeapon()
      const canAim = !G.reloadEnd && G.slideTimer <= 0
      const targetAim = G.aimHeld && canAim ? 1 : 0
      G.aimFactor += (targetAim - G.aimFactor) * Math.min(1, dt * 12)
      const targetScope = w.scope && G.aimHeld && canAim ? 1 : 0
      G.scopeFactor += (targetScope - G.scopeFactor) * Math.min(1, dt * 8)

      const desiredFov = baseFov + (w.adsFov - baseFov) * G.aimFactor
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = desiredFov
        camera.updateProjectionMatrix()
      }

      if (G.slideTimer > 0) {
        G.slideTimer = Math.max(0, G.slideTimer - dt)
        const factor = G.slideTimer / 0.52
        resolveHorizontal(G.slideVx * factor * dt, G.slideVz * factor * dt, 0.4)
        G.rollTilt += (-0.09 - G.rollTilt) * Math.min(1, dt * 16)
        G.stamina = Math.max(0, G.stamina - 18 * dt)
      } else {
        G.rollTilt += (0 - G.rollTilt) * Math.min(1, dt * 14)
        if (wantsSprint) G.stamina = Math.max(0, G.stamina - 24 * dt)
        else G.stamina = Math.min(100, G.stamina + (G.crouchHeld ? 22 : 16) * dt)

        if (moving) {
          const baseSpeed = wantsSprint ? 9.2 : G.aimHeld ? 4.1 : G.crouchHeld ? 3.2 : 5.6
          const sp = (baseSpeed * dt) / Math.hypot(f, s)
          const sin = Math.sin(G.yaw)
          const cos = Math.cos(G.yaw)
          resolveHorizontal((-sin * f + cos * s) * sp, (-cos * f - sin * s) * sp, 0.42)
        }
      }

      if (!G.grounded && moving) {
        const sp = (4.2 * 0.35 * dt) / Math.hypot(f, s)
        const sin = Math.sin(G.yaw)
        const cos = Math.cos(G.yaw)
        resolveHorizontal((-sin * f + cos * s) * sp, (-cos * f - sin * s) * sp, 0.42)
      }

      stepJumpBufferAndGround(dt)

      if (
        G.grounded &&
        !G.reloadEnd &&
        (k.ShiftLeft || k.ShiftRight) &&
        moving &&
        G.slideTimer <= 0 &&
        G.slideCooldown <= 0 &&
        G.stamina >= 18 &&
        G.crouchHeld
      ) {
        const len = Math.hypot(f, s) || 1
        const sin = Math.sin(G.yaw)
        const cos = Math.cos(G.yaw)
        G.slideVx = ((-sin * f + cos * s) / len) * 14.5
        G.slideVz = ((-cos * f - sin * s) / len) * 14.5
        G.slideTimer = 0.52
        G.slideCooldown = 0.85
        G.stamina = Math.max(0, G.stamina - 18)
        sfx(160, 0.14, 'triangle', 0.035)
      }

      const eyeBase = G.py + 1.6
      const eyeTarget =
        G.slideTimer > 0 ? G.py + 0.85 : G.crouchHeld ? G.py + 1.05 : eyeBase
      camera.position.y += (eyeTarget - camera.position.y) * Math.min(1, dt * 16)
      camera.position.y -= G.landDip * 0.4

      const wantsFire = w.auto ? G.mouseDown : G.fireQueued
      if (wantsFire && !G.reloadEnd && G.t - G.lastShotAt >= w.fireInterval) {
        tryFire()
        if (!w.auto) G.fireQueued = false
      }
      G.recoil = Math.max(0, G.recoil - dt * 0.30)
      flash.intensity = Math.max(0, flash.intensity - dt * 32)

      if (G.nextWaveAt && G.t >= G.nextWaveAt) {
        G.nextWaveAt = 0
        G.toSpawn = waveCount(G.wave)
        setBanner(`Wave ${G.wave}`, 2.4)
      }
      if (G.toSpawn > 0) {
        G.spawnT -= dt
        if (G.spawnT <= 0 && G.enemies.length < MAX_ENEMIES) {
          spawnEnemy()
          G.toSpawn -= 1
          G.spawnT = 0.75
        }
      } else if (!G.nextWaveAt && G.enemies.length === 0 && G.t > 3) {
        G.score += 150 * G.wave
        G.hp = Math.min(100, G.hp + 25)
        G.stamina = 100
        WEAPONS.forEach((wp, i) => {
          G.loaded[i] = wp.mag
          G.reserve[i] = wp.mag * 6
        })
        G.reloadEnd = 0
        G.reloadWeapon = -1
        G.wave += 1
        G.nextWaveAt = G.t + 2.8
        setBanner(`Wave ${G.wave}`, 2.5)
      }

      const playerSpeed =
        Math.hypot(
          (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0),
          (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0),
        ) * (G.slideTimer > 0 ? 14.5 : 5.6)

      for (const e of G.enemies) {
        updateEnemy(e, dt, playerSpeed)
        if (G.state === 'over') return
      }
    }

    function pickCoverCandidate(e) {
      const cx = e.group.position.x
      const cz = e.group.position.z
      const offsets = [
        [1.8, 0],
        [-1.8, 0],
        [0, 1.8],
        [0, -1.8],
        [1.3, 1.3],
        [-1.3, -1.3],
      ]
      for (const [ox, oz] of offsets) {
        const nx = cx + ox
        const nz = cz + oz
        if (blockedXZ(nx, nz, 0.46)) continue
        origin.set(nx, 1.5, nz)
        dir.set(G.px - origin.x, 1.4 - origin.y, G.pz - origin.z)
        const len = dir.length()
        if (len < 0.001) continue
        dir.normalize()
        losRay.set(origin, dir)
        losRay.far = len
        if (losRay.intersectObjects(solids, false).length > 0) {
          return new THREE.Vector3(nx, 0, nz)
        }
      }
      return null
    }

    function resolveHorizontalForEnemy(e, dx, dz) {
      const ex = e.group.position.x
      const ez = e.group.position.z
      if (!blockedXZ(ex + dx, ez, 0.46)) e.group.position.x += dx
      if (!blockedXZ(e.group.position.x, ez + dz, 0.46)) e.group.position.z += dz
      e.group.position.y = groundHeight(e.group.position.x, e.group.position.z)
    }

    function updateEnemy(e, dt, playerSpeed) {
      const ex = e.group.position.x
      const ez = e.group.position.z
      const dx = G.px - ex
      const dz = G.pz - ez
      const dist = Math.hypot(dx, dz) || 1
      const toPlayerX = dx / dist
      const toPlayerZ = dz / dist
      const perpX = -toPlayerZ * e.strafe
      const perpZ = toPlayerX * e.strafe

      e.group.rotation.y = Math.atan2(dx, dz)
      const baseScale = e.type.scale || 1
      e.group.scale.lerp(target.set(baseScale, baseScale, baseScale), 0.25)

      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt)
        if (!e.flashing) {
          e.flashing = true
          e.armorParts.forEach((m) => { m.material = e.mats.flash })
        }
      } else if (e.flashing) {
        e.flashing = false
        e.armorParts.forEach((m) => { m.material = e.mats.armor })
      }

      e.stunnedT = Math.max(0, e.stunnedT - dt)
      e.attackCooldown = Math.max(0, e.attackCooldown - dt)

      e.tacticT -= dt
      if (e.tacticT <= 0) {
        e.tacticT = 0.9 + Math.random() * 1.4
        const sinceDamage = G.t - e.lastDamagedAt
        if (sinceDamage < 1.5) {
          e.tactic = Math.random() < 0.6 ? 'flank' : 'retreat'
          e.coverGoal = pickCoverCandidate(e)
        } else if (e.typeKey === 'rusher' && dist > 8) {
          e.tactic = 'advance'
        } else if (dist < 5.5) {
          e.tactic = 'retreat'
        } else if (dist > 22 && e.typeKey !== 'marksman') {
          e.tactic = 'advance'
        } else {
          e.tactic = Math.random() < 0.6 ? 'flank' : 'strafe'
          if (e.typeKey === 'heavy' && Math.random() < 0.4) e.tactic = 'strafe'
        }
      }

      e.strafeT -= dt
      if (e.strafeT <= 0) {
        e.strafe *= -1
        e.strafeT = 0.8 + Math.random() * 1.3
      }

      let dirX = 0
      let dirZ = 0
      if (e.coverGoal && e.coverHold <= 0) {
        const cx = e.coverGoal.x - ex
        const cz = e.coverGoal.z - ez
        const cl = Math.hypot(cx, cz)
        if (cl < 0.4) {
          e.coverGoal = null
          e.coverHold = 1.2 + Math.random()
        } else {
          dirX = cx / cl
          dirZ = cz / cl
        }
      } else if (e.coverHold > 0) {
        e.coverHold = Math.max(0, e.coverHold - dt)
        dirX = perpX * 0.4
        dirZ = perpZ * 0.4
      } else if (e.tactic === 'advance') {
        const flankPush = e.typeKey === 'rusher' ? 0.45 * e.flankSign : 0.15 * e.flankSign
        dirX = toPlayerX + perpX * flankPush
        dirZ = toPlayerZ + perpZ * flankPush
      } else if (e.tactic === 'retreat') {
        dirX = -toPlayerX * 0.85 + perpX * 0.5
        dirZ = -toPlayerZ * 0.85 + perpZ * 0.5
      } else if (e.tactic === 'flank') {
        const radial = dist > 14 ? 0.5 : dist < 7 ? -0.4 : 0.05
        dirX = toPlayerX * radial + perpX * 0.95
        dirZ = toPlayerZ * radial + perpZ * 0.95
      } else {
        const radial = dist > 12 ? 0.35 : dist < 6 ? -0.3 : 0
        dirX = toPlayerX * radial + perpX * 0.85
        dirZ = toPlayerZ * radial + perpZ * 0.85
      }

      if (e.typeKey === 'rusher') {
        if (e.telegraphT > 0) {
          e.telegraphT = Math.max(0, e.telegraphT - dt)
          if (e.telegraph?.material) {
            e.telegraph.material.opacity = 0.45 * Math.sin((G.t - e.windupAt) * 20) + 0.55
          }
          dirX = 0
          dirZ = 0
          if (e.telegraphT <= 0) {
            const lungeSpeed = 12
            resolveHorizontalForEnemy(e, toPlayerX * lungeSpeed * dt, toPlayerZ * lungeSpeed * dt)
            if (dist < 1.8) hurtPlayer(e.damage * 1.6)
            if (e.telegraph) e.telegraph.material.opacity = 0
            e.attackCooldown = 1.8
            e.stunnedT = 0.35
          }
        } else if (dist < 5 && e.attackCooldown <= 0) {
          e.telegraphT = 0.55
          e.windupAt = G.t
        }
      }

      if (e.typeKey === 'heavy') {
        if (e.telegraphT > 0) {
          e.telegraphT = Math.max(0, e.telegraphT - dt)
          if (e.telegraph?.material) {
            e.telegraph.material.opacity = 0.4 * Math.sin((G.t - e.windupAt) * 16) + 0.5
          }
          dirX = 0
          dirZ = 0
          if (e.telegraphT <= 0) {
            if (dist < 3.6) hurtPlayer(e.damage * 1.2)
            if (e.telegraph) e.telegraph.material.opacity = 0
            e.attackCooldown = 2.4
          }
        } else if (dist < 3.2 && e.attackCooldown <= 0) {
          e.telegraphT = 0.7
          e.windupAt = G.t
        }
      }

      const mLen = Math.hypot(dirX, dirZ)
      if (mLen > 0.001) {
        dirX /= mLen
        dirZ /= mLen
        resolveHorizontalForEnemy(e, dirX * e.speed * dt, dirZ * e.speed * dt)
      }

      const actualSpeed =
        Math.hypot(e.group.position.x - ex, e.group.position.z - ez) / Math.max(dt, 0.001)
      const moveRatio = Math.min(1, actualSpeed / Math.max(0.1, e.speed))
      e.stridePhase += dt * (4.5 + actualSpeed * 2.2)
      const swing = Math.sin(e.stridePhase) * 0.62 * moveRatio

      e.leftLegPivot.rotation.x = swing
      e.rightLegPivot.rotation.x = -swing
      e.leftArmPivot.rotation.x = -swing * 0.65 - 0.15
      e.rightArmPivot.rotation.x = -0.35 + swing * 0.25
      e.torsoGroup.position.y = 0.72 + Math.abs(Math.cos(e.stridePhase)) * 0.04 * moveRatio
      e.torsoGroup.rotation.z = -e.strafe * 0.06 * moveRatio
      e.headGroup.rotation.y = Math.sin(e.stridePhase * 0.5) * 0.14
      e.fireAnim = Math.max(0, e.fireAnim - dt)

      if (e.laser) {
        if (e.typeKey === 'marksman' && e.cool <= 0.65 && dist < e.type.range) {
          e.laser.visible = true
          const pos = e.laser.geometry.attributes.position
          pos.setXYZ(0, e.group.position.x, 1.55, e.group.position.z)
          pos.setXYZ(1, G.px, camera.position.y, G.pz)
          pos.needsUpdate = true
        } else {
          e.laser.visible = false
        }
      }

      e.cool -= dt
      if (
        e.cool <= 0 &&
        dist < e.type.range &&
        e.stunnedT <= 0 &&
        e.telegraphT <= 0 &&
        e.typeKey !== 'rusher'
      ) {
        origin.set(e.group.position.x, 1.5, e.group.position.z)
        dir.set(G.px - origin.x, camera.position.y - origin.y, G.pz - origin.z)
        const len = dir.length()
        dir.normalize()
        losRay.set(origin, dir)
        losRay.far = len
        const blockedLOS = losRay.intersectObjects(solids, false).length > 0

        if (blockedLOS) {
          e.cool = 0.3
          if (!e.coverGoal && G.t - e.lastDamagedAt < 2.0) {
            e.coverGoal = pickCoverCandidate(e)
          }
        } else {
          if (e.burstLeft <= 0) {
            e.burstLeft =
              e.type.burst[0] +
              Math.floor(Math.random() * (e.type.burst[1] - e.type.burst[0] + 1))
            e.cool =
              (e.type.fireEvery[0] + Math.random() * (e.type.fireEvery[1] - e.type.fireEvery[0])) * 0.9
          } else {
            e.burstLeft -= 1
            e.cool = e.typeKey === 'smg' ? 0.16 : 0.18
          }
          e.rightArmPivot.rotation.x = -0.75
          e.fireAnim = 0.15
          sfx(e.typeKey === 'marksman' ? 180 : 240, 0.07, 'square', 0.018)

          const spread = 0.55
          const hitEnd = new THREE.Vector3(
            G.px + (Math.random() - 0.5) * spread,
            camera.position.y - 0.3 + (Math.random() - 0.5) * 0.4,
            G.pz + (Math.random() - 0.5) * spread,
          )
          addTracer(origin, hitEnd, true)

          const slidePenalty = G.slideTimer > 0 ? 0.18 : G.crouchHeld ? 0.06 : 0
          const movePenalty = Math.min(0.22, playerSpeed * 0.02)
          const chance = clamp(
            e.type.accuracy - dist * 0.011 - slidePenalty - movePenalty,
            0.06,
            0.72,
          )
          if (Math.random() < chance) hurtPlayer(e.damage)
        }
      }
    }

    // -----------------------------------------------------------------
    // Frame render
    // -----------------------------------------------------------------
    function frame(now) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      if (G.state === 'playing') update(dt)
      else {
        G.t += dt
        flash.intensity = Math.max(0, flash.intensity - dt * 32)
      }

      for (let i = fx.length - 1; i >= 0; i--) {
        fx[i].life -= dt
        if (fx[i].life <= 0) {
          const entry = fx[i]
          scene.remove(entry.m)
          if (entry.isLine) entry.m.geometry.dispose()
          if (entry.isLight) entry.m.dispose?.()
          fx.splice(i, 1)
        }
      }
      if (hitEl.current) {
        hitEl.current.style.opacity = String(
          Math.max(0, parseFloat(hitEl.current.style.opacity || '0') - dt * 6),
        )
      }
      if (hurtEl.current) {
        hurtEl.current.style.opacity = String(
          Math.max(0, parseFloat(hurtEl.current.style.opacity || '0') - dt * 1.5),
        )
      }

      camera.position.x = G.px
      camera.position.z = G.pz
      camera.rotation.y = G.yaw
      camera.rotation.x =
        G.pitch + G.recoil * (1 - G.aimFactor * 0.45) + G.hitFlinch * 0.06
      camera.rotation.z = G.rollTilt

      if (G.shake > 0) {
        const s = G.shake
        camera.position.x += (Math.random() - 0.5) * s
        camera.position.y += (Math.random() - 0.5) * s
        camera.rotation.z += (Math.random() - 0.5) * s * 0.25
      }

      rotatingRim.position.x = Math.sin(G.t * 0.3) * 12
      rotatingRim.position.z = Math.cos(G.t * 0.3) * 12
      rotatingRim.intensity = 2.4 + Math.sin(G.t * 0.7) * 0.4
      warmAccent.position.x = Math.sin(-G.t * 0.2) * 16
      warmAccent.position.z = Math.cos(-G.t * 0.2) * 16

      // Equip / reload animation
      const reloading = !!G.reloadEnd && G.reloadWeapon === G.weaponIdx
      const reloadProg = reloading
        ? clamp((G.t - G.reloadStart) / (G.reloadEnd - G.reloadStart || 1), 0, 1)
        : 0
      const reloadDip = reloading ? Math.sin(reloadProg * Math.PI) : 0

      const w = currentWeapon()
      const v = viewmodels[G.weaponIdx]
      const ads = G.aimFactor
      const scoped = G.scopeFactor

      // Crosshair-aware viewmodel anchoring — the model is offset right and
      // down so it never sits over the exact center reticle. As ADS increases
      // the model slides toward the sightline but stays below the reticle.
      const hipX = 0.26
      const hipY = (G.crouchHeld || G.slideTimer > 0 ? -0.19 : -0.23) - G.recoil * 0.2
      const hipZ = -0.44 + G.recoil * 1.5
      const adsX = w.scope ? 0.0 : 0.02
      const adsY = (w.scope ? -0.06 : -0.095) - G.recoil * 0.08
      const adsZ = (w.scope ? -0.30 : -0.36) + G.recoil * 1.1

      const equip = 1 - equipAnim
      const baseX = hipX + (adsX - hipX) * ads
      const baseY = hipY + (adsY - hipY) * ads
      const baseZ = hipZ + (adsZ - hipZ) * ads

      v.position.x = baseX
      v.position.y = baseY - equip * 0.18 - reloadDip * 0.06
      v.position.z = baseZ + equip * 0.12
      v.rotation.x = G.recoil * 0.65 + equip * -0.4 + reloadDip * 0.15
      v.rotation.y = (1 - ads) * 0.05 + equip * -0.1
      v.rotation.z = equip * 0.15 + reloadDip * 0.08
      v.visible = !(w.scope && scoped > 0.85)

      if (G.state === 'playing') {
        G.hudT += dt
        if (G.hudT > 0.06) {
          G.hudT = 0
          const hpRounded = Math.max(0, Math.round(G.hp))
          const lowHp = hpRounded <= 30
          const hotbar = WEAPONS.map((wp, i) => ({
            ammo: G.loaded[i],
            mag: wp.mag,
            reloading: !!G.reloadEnd && G.reloadWeapon === i,
          }))
          setHud({
            hp: hpRounded,
            stamina: Math.round(G.stamina),
            ammo: G.loaded[G.weaponIdx],
            magSize: w.mag,
            reserve: G.reserve[G.weaponIdx],
            weaponIdx: G.weaponIdx,
            weaponName: w.name,
            reloadProgress: reloadProg,
            reloading,
            sliding: G.slideTimer > 0,
            crouching: G.crouchHeld,
            aiming: G.aimFactor > 0.55,
            scoped: w.scope && G.scopeFactor > 0.85,
            wave: G.wave,
            score: Math.round(G.score),
            kills: G.kills,
            banner: G.t < G.bannerUntil ? G.banner : '',
            swapBanner: G.t < G.swapBannerUntil ? G.swapBanner : '',
            lowAmmo: G.loaded[G.weaponIdx] <= Math.ceil(w.mag * 0.2),
            lowHp,
            hitPulse: G.hitPulse,
            hotbar,
          })
          // Direct DOM updates for smooth bars (avoid React re-render stutter)
          if (hpFillRef.current) {
            const pct = clamp(hpRounded / 100, 0, 1)
            hpFillRef.current.style.transform = `scaleX(${pct})`
          }
          if (stFillRef.current) {
            stFillRef.current.style.transform = `scaleX(${clamp(G.stamina / 100, 0, 1)})`
          }
        }
      }
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(frame)

    // -----------------------------------------------------------------
    // Reset & teardown
    // -----------------------------------------------------------------
    function resetGame() {
      G.enemies.forEach((e) => {
        scene.remove(e.group)
        if (e.laser) {
          scene.remove(e.laser)
          e.laser.geometry.dispose()
        }
      })
      Object.assign(G, {
        t: 0,
        hp: 100,
        stamina: 100,
        wave: 1,
        score: 0,
        kills: 0,
        headshots: 0,
        enemies: [],
        toSpawn: 0,
        spawnT: 0,
        nextWaveAt: 1.4,
        px: 0,
        pz: 24,
        py: 0,
        vy: 0,
        grounded: true,
        groundY: 0,
        coyote: 0,
        jumpBuffer: 0,
        crouchHeld: false,
        aimHeld: false,
        slideTimer: 0,
        slideCooldown: 0,
        slideVx: 0,
        slideVz: 0,
        rollTilt: 0,
        weaponIdx: 0,
        loaded: WEAPONS.map((wp) => wp.mag),
        reserve: WEAPONS.map((wp) => wp.mag * 6),
        reloadStart: 0,
        reloadEnd: 0,
        reloadWeapon: -1,
        lastShotAt: -1,
        recoil: 0,
        aimFactor: 0,
        scopeFactor: 0,
        fireQueued: false,
        shake: 0,
        hitFlinch: 0,
        landDip: 0,
        muzzleFlashT: 0,
        hitPulse: 0,
        keys: {},
        mouseDown: false,
        hudT: 0,
        yaw: 0,
        pitch: 0,
      })
      equipAnim = 0
      viewmodels.forEach((v, i) => { v.visible = i === 0 })
      camera.position.set(0, 1.6, 24)
      setBanner('Wave 1', 2.2)
    }

    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(pendingResize)
      clearTimeout(lockRetryTimer)
      ro.disconnect()
      document.removeEventListener('pointerlockchange', onLockChange)
      document.removeEventListener('pointerlockerror', onLockError)
      document.removeEventListener('mousemove', onMouseMove)
      canvas.removeEventListener('mousedown', onMouseDown)
      canvas.removeEventListener('contextmenu', noMenu)
      canvas.removeEventListener('wheel', onWheel)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('resize', resize)
      window.removeEventListener('astralaunch:resize', resize)
      if (document.pointerLockElement === canvas) document.exitPointerLock?.()
      scene.traverse((o) => {
        o.geometry?.dispose?.()
        const m = o.material
        if (Array.isArray(m)) m.forEach((x) => x.dispose())
        else m?.dispose?.()
      })
      viewmodels.forEach((vm) => { if (vm.parent) vm.parent.remove(vm) })
      renderer.dispose()
      canvas.remove()
      actx?.close?.()
      actx = null
    }
  }, [api])

  const lifetime = saved.current

  const attachDmg = (el) => { hudRef.current.dmgLayer = el }
  const attachFeed = (el) => { hudRef.current.killFeed = el }
  const attachHit = (el) => {
    hudRef.current.hitmarker = el
    hitEl.current = el
  }

  // Dynamic crosshair gap: grows with movement/slide, shrinks in ADS.
  const chGap = hud.aiming ? 3 : hud.sliding ? 11 : hud.crouching ? 5 : 7

  return (
    <div className="fps">
      <div className="fps-view" ref={mountRef} />
      <div className="fps-dmg-layer" ref={attachDmg} aria-hidden="true" />
      <div className="fps-kill-feed" ref={attachFeed} aria-hidden="true" />
      {phase === 'playing' && (
        <div className="fps-hud" aria-hidden="true">
          {hud.scoped && (
            <div className="fps-scope">
              <div className="fps-scope-ring" />
              <div className="fps-scope-cross">
                <i /><i /><i /><i />
              </div>
            </div>
          )}
          <div className="fps-top">
            <span>Wave <b>{hud.wave}</b></span>
            <span>Score <b>{hud.score}</b></span>
            <span>Kills <b>{hud.kills}</b></span>
          </div>
          {hud.banner && <div className="fps-banner">{hud.banner}</div>}
          {hud.swapBanner && !hud.banner && <div className="fps-swap-banner">{hud.swapBanner}</div>}

          {!hud.scoped && (
            <div
              className={`crosshair ${hud.aiming ? 'aiming' : ''}`}
              style={{
                '--gap': `${chGap}px`,
                '--dot': hud.aiming ? '3px' : '2px',
              }}
            >
              <i className="dot" />
              <i className="t" />
              <i className="b" />
              <i className="l" />
              <i className="r" />
            </div>
          )}

          {hud.reloading && (
            <div className="fps-reload">
              <div className="fps-reload-bar">
                <span style={{ transform: `scaleX(${hud.reloadProgress})` }} />
              </div>
              <small>Reloading</small>
            </div>
          )}

          <div className="fps-bottom">
            <div className="vitals">
              <div className={`hp-wrap ${hud.lowHp ? 'low' : ''} ${hud.hitPulse > 0.3 ? 'hit' : ''}`}>
                <div className="hp-label">
                  <span>HP</span>
                  <b>{hud.hp}</b>
                </div>
                <div className="hp-track">
                  <span ref={hpFillRef} className="hp-fill" />
                  <span className="hp-glow" />
                </div>
                <div className="st-track">
                  <span ref={stFillRef} className="st-fill" />
                </div>
              </div>
            </div>
            <div className={`ammo ${hud.lowAmmo ? 'low' : ''}`}>
              <small>{hud.weaponName}</small>
              <span>
                {hud.reloading ? 'Reload' : `${hud.ammo}`}
                <em>/ {hud.magSize}</em>
              </span>
              {hud.aiming && !hud.scoped ? <em className="state">ADS</em> : null}
              {hud.scoped ? <em className="state">SCOPED</em> : null}
              {hud.sliding ? <em className="state">SLIDE</em> : hud.crouching ? <em className="state">CROUCH</em> : null}
            </div>
          </div>

          <div className="fps-hotbar" role="presentation">
            {WEAPONS.map((w, i) => {
              const slot = hud.hotbar[i]
              const active = i === hud.weaponIdx
              const slotLow = slot.ammo <= Math.ceil(slot.mag * 0.2)
              return (
                <button
                  key={w.id}
                  type="button"
                  className={`fps-slot ${active ? 'active' : ''} ${slotLow ? 'low' : ''} ${slot.reloading ? 'reloading' : ''}`}
                  onClick={() => ctl.current.swap(i)}
                  title={`${i + 1}: ${w.name}`}
                >
                  <span className="fps-slot-key">{i + 1}</span>
                  <span className="fps-slot-info">
                    <b>{w.short}</b>
                    <span className="fps-slot-pips">
                      {Array.from({ length: Math.min(slot.mag, 12) }).map((_, k) => {
                        const filled = k < Math.ceil((slot.ammo / slot.mag) * Math.min(slot.mag, 12))
                        return <i key={k} className={filled ? 'on' : ''} />
                      })}
                    </span>
                  </span>
                  <span className="fps-slot-ammo">
                    {slot.reloading ? '···' : slot.ammo}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div ref={hurtEl} className="fps-hurt" />
      <div ref={attachHit} className="fps-hit" />
      {phase !== 'playing' && (
        <div className="overlay fps-menu">
          {phase === 'over' && result ? (
            <>
              <h3>Down at wave {result.wave}</h3>
              <p>
                {result.score} points, {result.kills} kills, {result.headshots} headshots.
                {result.newBest ? ' New personal best!' : ''}
              </p>
            </>
          ) : phase === 'paused' ? (
            <h3>Paused</h3>
          ) : (
            <>
              <h3>Astra Strike</h3>
              <p>Four weapons, smarter bots, sliding, jumping, and a sniper scope. Survive the waves.</p>
            </>
          )}
          {note && <p className="hint bad">{note}</p>}
          {noPointer ? (
            <p className="hint bad">Astra Strike needs a mouse and keyboard. Open it on a desktop or laptop.</p>
          ) : (
            <button className="btn primary" onClick={() => (phase === 'paused' ? ctl.current.resume() : ctl.current.start())}>
              {phase === 'paused' ? 'Resume' : phase === 'over' ? 'Deploy again' : 'Deploy'}
            </button>
          )}
          <ul className="keys">
            <li><kbd>W A S D</kbd> move, <kbd>Space</kbd> jump, <kbd>Shift</kbd> sprint</li>
            <li><kbd>C</kbd>/<kbd>Ctrl</kbd> crouch (hold sprint to slide)</li>
            <li><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd> or scroll — swap weapon</li>
            <li><kbd>Right-Click</kbd>/<kbd>Q</kbd>/<kbd>E</kbd> aim · <kbd>Left-Click</kbd> fire</li>
            <li><kbd>R</kbd> reload, <kbd>Esc</kbd> pause</li>
          </ul>
          <label className="slider">
            Sensitivity {sens.toFixed(1)}
            <input type="range" min="0.3" max="2.5" step="0.1" value={sens} onChange={(e) => setSens(parseFloat(e.target.value))} />
          </label>
          {lifetime.kills > 0 && (
            <p className="hint">Career: {lifetime.kills} kills, {lifetime.headshots} headshots, best wave {lifetime.bestWave}.</p>
          )}
        </div>
      )}
    </div>
  )
}
