import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

const ARENA = 30
const MAG = 15
const RELOAD = 1.35

// cx, cz, width, height, depth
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
]

const AABBS = BOXES.map(([cx, cz, w, , d]) => ({
  minX: cx - w / 2,
  maxX: cx + w / 2,
  minZ: cz - d / 2,
  maxZ: cz + d / 2,
}))

function blocked(x, z, r) {
  if (Math.abs(x) > ARENA - r - 0.35 || Math.abs(z) > ARENA - r - 0.35) return true
  return AABBS.some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r)
}

let actx = null
function sfx(freq, dur, type = 'square', vol = 0.035) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const o = actx.createOscillator()
    const g = actx.createGain()
    const t = actx.currentTime
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq / 3), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + dur)
  } catch {
    /* audio unavailable */
  }
}

export default function TacticalShooter({ api }) {
  const mountRef = useRef(null)
  const ctl = useRef({ start() {}, resume() {} })
  const hitEl = useRef(null)
  const hurtEl = useRef(null)
  const saved = useRef(api.loadSave() || { kills: 0, headshots: 0, bestWave: 0, sens: 1 })
  const [phase, setPhase] = useState('menu') // menu | playing | paused | over
  const [hud, setHud] = useState({
    hp: 100,
    stamina: 100,
    ammo: MAG,
    reloading: false,
    sliding: false,
    crouching: false,
    aiming: false,
    wave: 1,
    score: 0,
    kills: 0,
    banner: '',
  })
  const [sens, setSens] = useState(saved.current.sens || 1)
  const [result, setResult] = useState(null)
  const [note, setNote] = useState('')
  const sensRef = useRef(sens)
  sensRef.current = sens
  const noPointer = useMemo(() => window.matchMedia?.('(hover: none)').matches, [])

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
    host.appendChild(renderer.domElement)
    const canvas = renderer.domElement

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x060911)
    scene.fog = new THREE.FogExp2(0x060911, 0.022)

    const baseFov = 76
    const adsFov = 48
    const camera = new THREE.PerspectiveCamera(baseFov, 16 / 9, 0.1, 110)
    camera.rotation.order = 'YXZ'
    scene.add(camera)

    // Atmospheric + rim lighting
    scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x0b1220, 1.15))
    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 0.85)
    keyLight.position.set(12, 24, 10)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0x2563eb, 0.45)
    rimLight.position.set(-16, 12, -14)
    scene.add(rimLight)

    // Arena floor, grid & perimeter
    const solids = []
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2, ARENA * 2),
      new THREE.MeshStandardMaterial({ color: 0x070c17, roughness: 0.85, metalness: 0.15 }),
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)

    const grid = new THREE.GridHelper(ARENA * 2, 30, 0x00d4ff, 0x102238)
    grid.position.y = 0.015
    scene.add(grid)

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0c1526,
      emissive: 0x06192b,
      roughness: 0.55,
      metalness: 0.35,
    })
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x00d4ff, transparent: true, opacity: 0.55 })

    const addBox = (cx, cz, w, h, d, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      m.position.set(cx, h / 2, cz)
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), edgeMat)
      m.add(edges)
      scene.add(m)
      solids.push(m)
    }

    const L = ARENA * 2
    addBox(0, -ARENA, L, 5.5, 1, wallMat)
    addBox(0, ARENA, L, 5.5, 1, wallMat)
    addBox(-ARENA, 0, 1, 5.5, L, wallMat)
    addBox(ARENA, 0, 1, 5.5, L, wallMat)
    BOXES.forEach(([cx, cz, w, h, d]) => addBox(cx, cz, w, h, d, wallMat))

    // Tactical Rifle Viewmodel
    const gun = new THREE.Group()
    const matReceiver = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.28 })
    const matShroud = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.38 })
    const matBarrel = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.22 })
    const matAccent = new THREE.MeshBasicMaterial({ color: 0x00d4ff })

    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.34), matReceiver)
    receiver.position.set(0, 0, -0.02)

    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.076, 0.28), matShroud)
    handguard.position.set(0, 0.006, -0.31)

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 10), matBarrel)
    barrel.rotation.x = Math.PI / 2
    barrel.position.set(0, 0.01, -0.52)

    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.06), matBarrel)
    muzzleBrake.position.set(0, 0.01, -0.63)

    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.025, 0.11), matShroud)
    opticBase.position.set(0, 0.062, -0.03)

    const opticLens = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.07), matAccent)
    opticLens.position.set(0, 0.082, -0.03)

    const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.15, 0.085), matShroud)
    magazine.position.set(0, -0.1, -0.14)
    magazine.rotation.x = 0.18

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.09, 0.2), matReceiver)
    stock.position.set(0, -0.018, 0.22)

    const railStrip = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.01, 0.24), matAccent)
    railStrip.position.set(0, 0.047, -0.31)

    gun.add(receiver, handguard, barrel, muzzleBrake, opticBase, opticLens, magazine, stock, railStrip)
    gun.position.set(0.24, -0.22, -0.44)
    camera.add(gun)

    const flash = new THREE.PointLight(0x38bdf8, 0, 8)
    flash.position.set(0.24, -0.12, -1.05)
    camera.add(flash)

    // Bot skin & armor materials + articulated limb geometries
    const matSkin = new THREE.MeshStandardMaterial({
      color: 0xd99b78,
      emissive: 0x1a0c06,
      roughness: 0.65,
      metalness: 0.05,
    })
    const matSuit = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x070d19,
      roughness: 0.55,
      metalness: 0.25,
    })
    const matArmor = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x2b070c,
      roughness: 0.42,
      metalness: 0.45,
    })
    const matVisor = new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    const matHit = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const matShadow = new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })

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
    const matSpark = new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    const matTracerPlayer = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    const matTracerEnemy = new THREE.LineBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.75 })

    const ray = new THREE.Raycaster()
    const losRay = new THREE.Raycaster()
    const center = new THREE.Vector2(0, 0)
    const fx = []

    const G = {
      state: 'menu',
      t: 0,
      hp: 100,
      stamina: 100,
      ammo: MAG,
      reloadEnd: 0,
      lastShot: -1,
      recoil: 0,
      aimFactor: 0,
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
      yaw: 0,
      pitch: 0,
      px: 0,
      pz: 24,
      py: 1.6,
      vy: 0,
      grounded: true,
      crouchHeld: false,
      aimHeld: false,
      slideTimer: 0,
      slideCooldown: 0,
      slideVx: 0,
      slideVz: 0,
      rollTilt: 0,
      keys: {},
      mouseDown: false,
      hudT: 0,
    }

    const waveCount = (w) => 3 + w * 2
    const setBanner = (text, secs) => {
      G.banner = text
      G.bannerUntil = G.t + secs
    }

    function addTracer(startVec, endVec, isEnemy = false) {
      const geo = new THREE.BufferGeometry().setFromPoints([startVec.clone(), endVec.clone()])
      const line = new THREE.Line(geo, isEnemy ? matTracerEnemy : matTracerPlayer)
      scene.add(line)
      fx.push({ m: line, life: 0.08, isLine: true })
    }

    function makeEnemy() {
      const group = new THREE.Group()
      const hitParts = []
      const skinParts = []

      const registerHit = (mesh, part, isSkin = false) => {
        mesh.userData = { part }
        hitParts.push(mesh)
        if (isSkin) skinParts.push(mesh)
      }

      // Lower body & animated legs
      const leftLegPivot = new THREE.Group()
      leftLegPivot.position.set(-0.17, 0.72, 0)
      const leftLeg = new THREE.Mesh(geoLeg, matSuit)
      leftLeg.position.y = -0.36
      leftLegPivot.add(leftLeg)
      registerHit(leftLeg, 'body', false)

      const rightLegPivot = new THREE.Group()
      rightLegPivot.position.set(0.17, 0.72, 0)
      const rightLeg = new THREE.Mesh(geoLeg, matSuit)
      rightLeg.position.y = -0.36
      rightLegPivot.add(rightLeg)
      registerHit(rightLeg, 'body', false)

      // Upper body
      const torsoGroup = new THREE.Group()
      torsoGroup.position.set(0, 0.72, 0)

      const torso = new THREE.Mesh(geoTorso, matSuit)
      torso.position.y = 0.36
      torsoGroup.add(torso)
      registerHit(torso, 'body', false)

      const chest = new THREE.Mesh(geoChest, matArmor)
      chest.position.set(0, 0.44, 0.02)
      torsoGroup.add(chest)
      registerHit(chest, 'body', false)

      const pack = new THREE.Mesh(geoPack, matSuit)
      pack.position.set(0, 0.42, -0.24)
      torsoGroup.add(pack)
      registerHit(pack, 'body', false)

      // Head & helmet
      const headGroup = new THREE.Group()
      headGroup.position.set(0, 0.76, 0)

      const head = new THREE.Mesh(geoHead, matSkin)
      head.position.y = 0.19
      headGroup.add(head)
      registerHit(head, 'head', true)

      const helmet = new THREE.Mesh(geoHelmet, matArmor)
      helmet.position.set(0, 0.34, 0)
      headGroup.add(helmet)
      registerHit(helmet, 'head', false)

      const visor = new THREE.Mesh(geoVisor, matVisor)
      visor.position.set(0, 0.21, 0.18)
      headGroup.add(visor)
      registerHit(visor, 'head', false)

      torsoGroup.add(headGroup)

      // Animated arms + weapon on right arm
      const leftArmPivot = new THREE.Group()
      leftArmPivot.position.set(-0.44, 0.64, 0)
      const leftShoulder = new THREE.Mesh(geoShoulder, matArmor)
      leftShoulder.position.y = -0.05
      const leftArm = new THREE.Mesh(geoArm, matSkin)
      leftArm.position.y = -0.28
      leftArmPivot.add(leftShoulder, leftArm)
      registerHit(leftArm, 'body', true)

      const rightArmPivot = new THREE.Group()
      rightArmPivot.position.set(0.44, 0.64, 0)
      const rightShoulder = new THREE.Mesh(geoShoulder, matArmor)
      rightShoulder.position.y = -0.05
      const rightArm = new THREE.Mesh(geoArm, matSkin)
      rightArm.position.set(0, -0.24, 0.1)
      rightArm.rotation.x = -1.15
      const botGun = new THREE.Mesh(geoBotGun, matSuit)
      botGun.position.set(0, -0.44, 0.28)
      rightArmPivot.add(rightShoulder, rightArm, botGun)
      registerHit(rightArm, 'body', true)

      torsoGroup.add(leftArmPivot, rightArmPivot)

      const shadow = new THREE.Mesh(geoShadow, matShadow)
      shadow.position.y = 0.02

      group.add(leftLegPivot, rightLegPivot, torsoGroup, shadow)

      return {
        group,
        parts: hitParts,
        skinParts,
        armorParts: [chest, helmet],
        leftLegPivot,
        rightLegPivot,
        leftArmPivot,
        rightArmPivot,
        torsoGroup,
        headGroup,
        shadow,
      }
    }

    function spawnEnemy() {
      for (let i = 0; i < 45; i++) {
        const x = (Math.random() * 2 - 1) * (ARENA - 3)
        const z = (Math.random() * 2 - 1) * (ARENA - 3)
        if (blocked(x, z, 0.75) || Math.hypot(x - G.px, z - G.pz) < 16) continue
        const rig = makeEnemy()
        rig.group.position.set(x, 0, z)
        const roles = ['flanker', 'rusher', 'skirmisher']
        const e = {
          ...rig,
          hp: 100 + Math.min(60, (G.wave - 1) * 12),
          speed: Math.min(4.8, 2.5 + G.wave * 0.16),
          role: roles[Math.floor(Math.random() * roles.length)],
          tactic: 'advance',
          tacticT: 1.2 + Math.random() * 1.8,
          cool: 0.7 + Math.random() * 0.9,
          burstLeft: 0,
          strafe: Math.random() < 0.5 ? 1 : -1,
          strafeT: 0.8 + Math.random() * 1.4,
          flankSign: Math.random() < 0.5 ? 1 : -1,
          stridePhase: Math.random() * Math.PI * 2,
          hitFlash: 0,
          flashing: false,
        }
        e.parts.forEach((p) => {
          p.userData.enemy = e
        })
        scene.add(e.group)
        G.enemies.push(e)
        return
      }
    }

    const startReload = () => {
      if (G.reloadEnd || G.ammo === MAG) return
      G.reloadEnd = G.t + RELOAD
      sfx(300, 0.15, 'triangle', 0.03)
    }

    const triggerJump = () => {
      if (G.state !== 'playing' || !G.grounded) return
      G.vy = 7.4
      G.grounded = false
      if (G.slideTimer > 0) {
        G.slideTimer = 0
        G.slideVx = 0
        G.slideVz = 0
      }
      sfx(220, 0.09, 'sine', 0.03)
    }

    const triggerSlideOrCrouch = () => {
      if (G.state !== 'playing') return
      const moving = !!(G.keys.KeyW || G.keys.KeyS || G.keys.KeyA || G.keys.KeyD)
      const sprinting = !!(G.keys.ShiftLeft || G.keys.ShiftRight)
      if (G.grounded && sprinting && moving && G.slideTimer <= 0 && G.slideCooldown <= 0 && G.stamina >= 18) {
        const f = (G.keys.KeyW ? 1 : 0) - (G.keys.KeyS ? 1 : 0)
        const s = (G.keys.KeyD ? 1 : 0) - (G.keys.KeyA ? 1 : 0)
        const len = Math.hypot(f, s) || 1
        const sin = Math.sin(G.yaw)
        const cos = Math.cos(G.yaw)
        const dirX = (-sin * f + cos * s) / len
        const dirZ = (-cos * f - sin * s) / len
        G.slideVx = dirX * 14.5
        G.slideVz = dirZ * 14.5
        G.slideTimer = 0.52
        G.slideCooldown = 0.85
        G.stamina = Math.max(0, G.stamina - 18)
        sfx(160, 0.14, 'triangle', 0.035)
      }
      G.crouchHeld = true
    }

    function spark(point) {
      const m = new THREE.Mesh(geoSpark, matSpark)
      m.position.copy(point)
      scene.add(m)
      fx.push({ m, life: 0.15 })
    }

    function hurt(d) {
      G.hp -= d
      if (hurtEl.current) hurtEl.current.style.opacity = '0.65'
      sfx(110, 0.15, 'sawtooth', 0.05)
      if (G.hp <= 0) gameOver()
    }

    function damage(e, amt, head, point) {
      e.hp -= amt
      e.hitFlash = 0.12
      e.group.scale.setScalar(1.06)
      spark(point)
      if (hitEl.current) {
        hitEl.current.style.opacity = '1'
        hitEl.current.dataset.head = head ? '1' : '0'
      }
      sfx(head ? 920 : 620, 0.06, 'triangle', 0.04)
      if (e.hp <= 0) {
        scene.remove(e.group)
        G.enemies = G.enemies.filter((x) => x !== e)
        G.kills += 1
        G.score += 100 + (head ? 50 : 0)
        if (head) G.headshots += 1
        sfx(140, 0.25, 'sawtooth', 0.05)
      }
    }

    function fire() {
      if (G.ammo <= 0) return startReload()
      G.ammo -= 1
      G.lastShot = G.t
      const adsScale = G.aimFactor > 0.5 ? 0.65 : 1
      G.recoil = Math.min(G.recoil + 0.025 * adsScale, 0.12)
      flash.intensity = 2.6
      sfx(195, 0.07, 'square', 0.045)

      ray.setFromCamera(center, camera)
      // Subtle accuracy spread when hip-firing; tighter while aiming or crouching
      const spread = G.aimFactor > 0.6 ? 0.002 : G.slideTimer > 0 ? 0.025 : G.crouchHeld ? 0.008 : 0.015
      ray.ray.direction.x += (Math.random() - 0.5) * spread
      ray.ray.direction.y += (Math.random() - 0.5) * spread
      ray.ray.direction.z += (Math.random() - 0.5) * spread
      ray.ray.direction.normalize()

      ray.far = 75
      const targets = [...solids, ...G.enemies.flatMap((e) => e.parts)]
      const hit = ray.intersectObjects(targets, false)[0]

      const muzzlePos = new THREE.Vector3(0, 0.01, -0.66).applyMatrix4(gun.matrixWorld)
      const endPos = hit ? hit.point : ray.ray.origin.clone().addScaledVector(ray.ray.direction, 65)
      addTracer(muzzlePos, endPos, false)

      if (hit) {
        const ud = hit.object.userData
        if (ud.enemy) damage(ud.enemy, ud.part === 'head' ? 75 : 30, ud.part === 'head', hit.point)
        else spark(hit.point)
      }
      if (G.ammo === 0) startReload()
      return undefined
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

    function resetGame() {
      G.enemies.forEach((e) => scene.remove(e.group))
      Object.assign(G, {
        t: 0,
        hp: 100,
        stamina: 100,
        ammo: MAG,
        reloadEnd: 0,
        lastShot: -1,
        recoil: 0,
        aimFactor: 0,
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
        py: 1.6,
        vy: 0,
        grounded: true,
        crouchHeld: false,
        aimHeld: false,
        slideTimer: 0,
        slideCooldown: 0,
        slideVx: 0,
        slideVz: 0,
        rollTilt: 0,
        yaw: 0,
        pitch: 0,
        keys: {},
      })
      setBanner('Wave 1', 2.2)
    }

    // Pointer lock with a bounded retry. Browsers can reject requestPointerLock
    // during/just after a fullscreen transition, or when the element lost its
    // "transient user activation" (e.g. Esc out of fullscreen also released the
    // lock). We retry once after the layout has settled instead of surfacing a
    // scary error on the first attempt.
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
      const aimMult = G.aimHeld ? 0.65 : 1
      const k = 0.0021 * sensRef.current * aimMult
      G.yaw -= e.movementX * k
      G.pitch = Math.max(-1.45, Math.min(1.45, G.pitch - e.movementY * k))
    }
    const onMouseDown = (e) => {
      if (G.state !== 'playing') return
      if (e.button === 0) G.mouseDown = true
      if (e.button === 2) G.aimHeld = true
    }
    const onMouseUp = (e) => {
      if (e.button === 0) G.mouseDown = false
      if (e.button === 2) G.aimHeld = false
    }
    const onKeyDown = (e) => {
      if (G.state !== 'playing') return
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'ControlLeft', 'KeyQ', 'KeyE'].includes(e.code)) {
        e.preventDefault()
      }
      G.keys[e.code] = true
      if (e.code === 'Space') triggerJump()
      else if (e.code === 'KeyC' || e.code === 'ControlLeft') triggerSlideOrCrouch()
      else if (e.code === 'KeyQ' || e.code === 'KeyE') G.aimHeld = true
      else if (e.code === 'KeyR') startReload()
    }
    const onKeyUp = (e) => {
      G.keys[e.code] = false
      if (e.code === 'KeyC' || e.code === 'ControlLeft') G.crouchHeld = false
      if (e.code === 'KeyQ' || e.code === 'KeyE') G.aimHeld = false
    }
    const noMenu = (e) => e.preventDefault()

    document.addEventListener('pointerlockchange', onLockChange)
    document.addEventListener('pointerlockerror', onLockError)
    document.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('contextmenu', noMenu)
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    // Robust resize: skip zero-size frames (happen transiently during a
    // fullscreen transition) and retry on the next frame so the renderer
    // and camera land on the final box.
    let pendingResize = 0
    const applySize = () => {
      const w = host.clientWidth || 0
      const h = host.clientHeight || 0
      if (w > 0 && h > 0) {
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      } else {
        // Host not laid out yet — try again next frame.
        pendingResize = requestAnimationFrame(applySize)
      }
    }
    const resize = () => {
      cancelAnimationFrame(pendingResize)
      pendingResize = requestAnimationFrame(applySize)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(host)
    // GameShell dispatches this after fullscreen transitions; listen as a
    // belt-and-braces fallback for browsers where RO doesn't fire.
    window.addEventListener('astralaunch:resize', resize)
    window.addEventListener('resize', resize)
    resize()

    const dir = new THREE.Vector3()
    const origin = new THREE.Vector3()
    const target = new THREE.Vector3()
    let last = performance.now()
    let raf = 0

    function moveBody(dx, dz, radius = 0.42) {
      if (dx && !blocked(G.px + dx, G.pz, radius)) G.px += dx
      if (dz && !blocked(G.px, G.pz + dz, radius)) G.pz += dz
    }

    function update(dt) {
      G.t += dt
      const k = G.keys
      const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)
      const s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)
      const moving = !!(f || s)
      const wantsSprint = !!(k.ShiftLeft || k.ShiftRight) && moving && !G.crouchHeld && !G.aimHeld && G.slideTimer <= 0 && G.stamina > 3

      G.slideCooldown = Math.max(0, G.slideCooldown - dt)

      const targetAim = G.aimHeld && !G.reloadEnd && G.slideTimer <= 0 ? 1 : 0
      G.aimFactor += (targetAim - G.aimFactor) * Math.min(1, dt * 15)
      const desiredFov = baseFov + (adsFov - baseFov) * G.aimFactor
      if (Math.abs(camera.fov - desiredFov) > 0.05) {
        camera.fov = desiredFov
        camera.updateProjectionMatrix()
      }

      if (G.slideTimer > 0) {
        G.slideTimer = Math.max(0, G.slideTimer - dt)
        const factor = G.slideTimer / 0.52
        moveBody(G.slideVx * factor * dt, G.slideVz * factor * dt, 0.4)
        G.rollTilt += (-0.09 - G.rollTilt) * Math.min(1, dt * 16)
      } else {
        G.rollTilt += (0 - G.rollTilt) * Math.min(1, dt * 14)
        if (wantsSprint) {
          G.stamina = Math.max(0, G.stamina - 24 * dt)
        } else {
          G.stamina = Math.min(100, G.stamina + (G.crouchHeld ? 22 : 16) * dt)
        }

        if (moving) {
          const baseSpeed = wantsSprint ? 9.2 : G.aimHeld ? 4.1 : G.crouchHeld ? 3.2 : 5.6
          const sp = (baseSpeed * dt) / Math.hypot(f, s)
          const sin = Math.sin(G.yaw)
          const cos = Math.cos(G.yaw)
          moveBody((-sin * f + cos * s) * sp, (-cos * f - sin * s) * sp, 0.42)
        }
      }

      // Jump & gravity
      if (!G.grounded || G.vy !== 0) {
        G.vy -= 19.5 * dt
        G.py += G.vy * dt
        if (G.py <= 1.6) {
          G.py = 1.6
          G.vy = 0
          G.grounded = true
        }
      }

      const eyeTarget = G.slideTimer > 0 ? 0.85 : G.crouchHeld ? 1.05 : 1.6
      camera.position.y += (eyeTarget - camera.position.y) * Math.min(1, dt * 16)

      // Weapon
      if (G.reloadEnd && G.t >= G.reloadEnd) {
        G.ammo = MAG
        G.reloadEnd = 0
      }
      const fireInterval = G.aimFactor > 0.6 ? 0.105 : G.crouchHeld || G.slideTimer > 0 ? 0.11 : 0.125
      if (G.mouseDown && !G.reloadEnd && G.t - G.lastShot > fireInterval) fire()
      G.recoil = Math.max(0, G.recoil - dt * 0.28)
      flash.intensity = Math.max(0, flash.intensity - dt * 32)

      // Waves
      if (G.nextWaveAt && G.t >= G.nextWaveAt) {
        G.nextWaveAt = 0
        G.toSpawn = waveCount(G.wave)
      }
      if (G.toSpawn > 0) {
        G.spawnT -= dt
        if (G.spawnT <= 0 && G.enemies.length < 8) {
          spawnEnemy()
          G.toSpawn -= 1
          G.spawnT = 0.85
        }
      } else if (!G.nextWaveAt && G.enemies.length === 0) {
        G.score += 150 * G.wave
        G.hp = Math.min(100, G.hp + 25)
        G.stamina = 100
        G.ammo = MAG
        G.reloadEnd = 0
        G.wave += 1
        G.nextWaveAt = G.t + 2.8
        setBanner(`Wave ${G.wave}`, 2.5)
      }

      // Articulated bot movement, limb animation & AI
      const fireEvery = Math.max(0.75, 1.45 - G.wave * 0.05)
      const dmg = 5 + Math.min(8, G.wave)
      for (const e of G.enemies) {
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
        e.group.scale.lerp(target.set(1, 1, 1), 0.25)

        if (e.hitFlash > 0) {
          e.hitFlash = Math.max(0, e.hitFlash - dt)
          if (!e.flashing) {
            e.flashing = true
            e.armorParts.forEach((m) => { m.material = matHit })
          }
        } else if (e.flashing) {
          e.flashing = false
          e.armorParts.forEach((m) => { m.material = matArmor })
        }

        e.tacticT -= dt
        if (e.tacticT <= 0) {
          e.tacticT = 1.1 + Math.random() * 1.7
          if (e.hp < 35 && dist < 18) e.tactic = 'flank'
          else if (e.role === 'rusher' && dist > 9) e.tactic = 'advance'
          else if (dist < 6.5) e.tactic = 'retreat'
          else e.tactic = Math.random() < 0.65 ? 'flank' : 'strafe'
        }

        e.strafeT -= dt
        if (e.strafeT <= 0) {
          e.strafe *= -1
          e.strafeT = 0.75 + Math.random() * 1.35
        }

        let dirX = 0
        let dirZ = 0
        if (e.tactic === 'advance') {
          const flankPush = e.role === 'flanker' ? 0.45 * e.flankSign : 0.15 * e.flankSign
          dirX = toPlayerX + perpX * flankPush
          dirZ = toPlayerZ + perpZ * flankPush
        } else if (e.tactic === 'retreat') {
          dirX = -toPlayerX * 0.8 + perpX * 0.65
          dirZ = -toPlayerZ * 0.8 + perpZ * 0.65
        } else if (e.tactic === 'flank') {
          const radial = dist > 14 ? 0.55 : dist < 7 ? -0.35 : 0.1
          dirX = toPlayerX * radial + perpX * 0.92
          dirZ = toPlayerZ * radial + perpZ * 0.92
        } else {
          const radial = dist > 12 ? 0.35 : dist < 6 ? -0.3 : 0
          dirX = toPlayerX * radial + perpX * 0.85
          dirZ = toPlayerZ * radial + perpZ * 0.85
        }

        const mLen = Math.hypot(dirX, dirZ) || 1
        dirX /= mLen
        dirZ /= mLen

        const stepX = dirX * e.speed * dt
        const stepZ = dirZ * e.speed * dt
        const movedX = !blocked(ex + stepX, ez, 0.46)
        if (movedX) e.group.position.x += stepX
        const movedZ = !blocked(e.group.position.x, ez + stepZ, 0.46)
        if (movedZ) e.group.position.z += stepZ

        if (!movedX || !movedZ) {
          const altX = perpX * e.speed * 0.85 * dt
          const altZ = perpZ * e.speed * 0.85 * dt
          if (!blocked(e.group.position.x + altX, e.group.position.z, 0.46)) e.group.position.x += altX
          if (!blocked(e.group.position.x, e.group.position.z + altZ, 0.46)) e.group.position.z += altZ
          if (Math.random() < dt * 3) e.strafe *= -1
        }

        // Limb & head animation
        const actualSpeed = Math.hypot(e.group.position.x - ex, e.group.position.z - ez) / Math.max(dt, 0.001)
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

        // Burst fire with line-of-sight check
        e.cool -= dt
        if (e.cool <= 0 && dist < 29) {
          origin.set(e.group.position.x, 1.5, e.group.position.z)
          const targetEyeY = camera.position.y - 0.15
          dir.set(G.px - origin.x, targetEyeY - origin.y, G.pz - origin.z)
          const len = dir.length()
          dir.normalize()
          losRay.set(origin, dir)
          losRay.far = len
          if (losRay.intersectObjects(solids, false).length === 0) {
            if (e.burstLeft <= 0) {
              e.burstLeft = Math.random() < 0.4 ? 2 : 1
              e.cool = fireEvery * (0.85 + Math.random() * 0.45)
            } else {
              e.burstLeft -= 1
              e.cool = 0.18
            }
            e.rightArmPivot.rotation.x = -0.75
            sfx(240, 0.07, 'square', 0.018)
            const hitEnd = new THREE.Vector3(
              G.px + (Math.random() - 0.5) * 1.1,
              targetEyeY + (Math.random() - 0.5) * 0.6,
              G.pz + (Math.random() - 0.5) * 1.1,
            )
            addTracer(origin, hitEnd, true)

            const slidePenalty = G.slideTimer > 0 ? 0.14 : G.crouchHeld ? 0.07 : 0
            const chance = Math.max(0.08, Math.min(0.5, 0.56 - dist * 0.013 - slidePenalty))
            if (Math.random() < chance) hurt(dmg)
          } else {
            e.cool = 0.25
          }
        }
        if (G.state === 'over') return
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      if (G.state === 'playing') update(dt)

      for (let i = fx.length - 1; i >= 0; i--) {
        fx[i].life -= dt
        if (fx[i].life <= 0) {
          scene.remove(fx[i].m)
          if (fx[i].isLine) fx[i].m.geometry.dispose()
          fx.splice(i, 1)
        }
      }
      if (hitEl.current) hitEl.current.style.opacity = String(Math.max(0, parseFloat(hitEl.current.style.opacity || '0') - dt * 6))
      if (hurtEl.current) hurtEl.current.style.opacity = String(Math.max(0, parseFloat(hurtEl.current.style.opacity || '0') - dt * 1.5))

      camera.position.x = G.px
      camera.position.z = G.pz
      camera.rotation.y = G.yaw
      camera.rotation.x = G.pitch + G.recoil * (1 - G.aimFactor * 0.45)
      camera.rotation.z = G.rollTilt

      // Smoothly transition rifle between hip-fire and ADS
      const hipX = 0.24
      const hipY = (G.crouchHeld || G.slideTimer > 0 ? -0.18 : -0.22) - G.recoil * 0.2
      const hipZ = -0.44 + G.recoil * 1.5
      const adsX = 0
      const adsY = -0.078 - G.recoil * 0.08
      const adsZ = -0.34 + G.recoil * 1.1

      gun.position.x = hipX + (adsX - hipX) * G.aimFactor
      gun.position.y = hipY + (adsY - hipY) * G.aimFactor
      gun.position.z = hipZ + (adsZ - hipZ) * G.aimFactor
      gun.rotation.x = G.recoil * 0.65

      if (G.state === 'playing') {
        G.hudT += dt
        if (G.hudT > 0.08) {
          G.hudT = 0
          setHud({
            hp: Math.max(0, Math.round(G.hp)),
            stamina: Math.round(G.stamina),
            ammo: G.ammo,
            reloading: !!G.reloadEnd,
            sliding: G.slideTimer > 0,
            crouching: G.crouchHeld,
            aiming: G.aimFactor > 0.55,
            wave: G.wave,
            score: Math.round(G.score),
            kills: G.kills,
            banner: G.t < G.bannerUntil ? G.banner : '',
          })
        }
      }
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(frame)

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
      renderer.dispose()
      canvas.remove()
      actx?.close?.()
      actx = null
    }
  }, [api])

  const lifetime = saved.current

  return (
    <div className="fps">
      <div className="fps-view" ref={mountRef} />
      {phase === 'playing' && (
        <div className="fps-hud" aria-hidden="true">
          <div className="fps-top">
            <span>Wave <b>{hud.wave}</b></span>
            <span>Score <b>{hud.score}</b></span>
            <span>Kills <b>{hud.kills}</b></span>
            <span>Stamina <b>{hud.stamina}%</b></span>
          </div>
          {hud.banner && <div className="fps-banner">{hud.banner}</div>}
          <div className={`crosshair ${hud.aiming ? 'aiming' : ''}`}><i /><i /><i /><i /></div>
          <div className="fps-bottom">
            <div className="hp"><span style={{ width: `${hud.hp}%` }} /><em>{hud.hp}</em></div>
            <div className="ammo">
              {hud.reloading ? 'Reloading' : `${hud.ammo} / ${MAG}`}
              {hud.aiming ? ' · ADS' : ''}
              {hud.sliding ? ' · SLIDE' : hud.crouching ? ' · CROUCH' : ''}
            </div>
          </div>
        </div>
      )}
      <div ref={hurtEl} className="fps-hurt" />
      <div ref={hitEl} className="fps-hit" />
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
              <p>Aim down sights, sprint, jump, and slide through waves of tactical bots.</p>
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
            <li><kbd>W A S D</kbd> move</li>
            <li><kbd>Shift</kbd> sprint, <kbd>Space</kbd> jump</li>
            <li><kbd>C</kbd> or <kbd>Ctrl</kbd> crouch / slide while sprinting</li>
            <li><kbd>Right-Click</kbd> or <kbd>Q/E</kbd> aim, <kbd>Left-Click</kbd> fire</li>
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
