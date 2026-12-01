import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

const ARENA = 30 // half-size of the square arena
const MAG = 15
const RELOAD = 1.4
// cx, cz, width, height, depth
const BOXES = [
  [-8, -6, 4, 3, 4], [9, -9, 5, 2, 3], [0, 8, 6, 2.4, 2], [-14, 10, 3, 4, 5], [14, 7, 4, 3, 4],
  [-4, -16, 7, 2, 2], [17, -16, 3, 3, 3], [-19, -5, 3, 2.6, 6], [5, -2, 2.4, 2, 2.4], [-10, 19, 5, 2.4, 2],
]
const AABBS = BOXES.map(([cx, cz, w, , d]) => ({
  minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2,
}))

function blocked(x, z, r) {
  if (Math.abs(x) > ARENA - r - 0.3 || Math.abs(z) > ARENA - r - 0.3) return true
  return AABBS.some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r)
}

let actx = null
function sfx(freq, dur, type = 'square', vol = 0.04) {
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
  const [hud, setHud] = useState({ hp: 100, ammo: MAG, reloading: false, wave: 1, score: 0, kills: 0, banner: '' })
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
    scene.background = new THREE.Color(0x0a0c0f)
    scene.fog = new THREE.Fog(0x0a0c0f, 14, 52)
    const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 100)
    camera.rotation.order = 'YXZ'
    scene.add(camera)

    scene.add(new THREE.HemisphereLight(0xb0d8b0, 0x101828, 1.1))
    const sun = new THREE.DirectionalLight(0xffffff, 0.7)
    sun.position.set(8, 20, 6)
    scene.add(sun)

    // Arena
    const solids = []
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2, ARENA * 2),
      new THREE.MeshStandardMaterial({ color: 0x080d18, roughness: 1 }),
    )
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)
    const grid = new THREE.GridHelper(ARENA * 2, ARENA * 2, 0x39ff14, 0x103a12)
    grid.position.y = 0.01
    scene.add(grid)

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x0c1424, emissive: 0x0b2a0d, roughness: 0.8 })
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x39ff14 })
    const addBox = (cx, cz, w, h, d, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
      m.position.set(cx, h / 2, cz)
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), edgeMat))
      scene.add(m)
      solids.push(m)
    }
    const L = ARENA * 2
    addBox(0, -ARENA, L, 5, 1, wallMat)
    addBox(0, ARENA, L, 5, 1, wallMat)
    addBox(-ARENA, 0, 1, 5, L, wallMat)
    addBox(ARENA, 0, 1, 5, L, wallMat)
    BOXES.forEach(([cx, cz, w, h, d]) => addBox(cx, cz, w, h, d, wallMat))

    // Viewmodel
    const gun = new THREE.Group()
    const gunBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.11, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x9aa3b2, metalness: 0.6, roughness: 0.4 }),
    )
    const gunStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.02, 0.3),
      new THREE.MeshBasicMaterial({ color: 0x39ff14 }),
    )
    gunStrip.position.set(0, 0.06, -0.05)
    gun.add(gunBody, gunStrip)
    gun.position.set(0.22, -0.22, -0.5)
    camera.add(gun)
    const flash = new THREE.PointLight(0x39ff14, 0, 7)
    flash.position.set(0.22, -0.12, -1)
    camera.add(flash)

    // Shared enemy assets
    const matBody = new THREE.MeshStandardMaterial({ color: 0x6d1024, emissive: 0x2a0a0a })
    const matHead = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d })
    const matVisor = new THREE.MeshBasicMaterial({ color: 0x39ff14 })
    const geoBody = new THREE.BoxGeometry(0.8, 1.1, 0.5)
    const geoLegs = new THREE.BoxGeometry(0.6, 0.45, 0.4)
    const geoHead = new THREE.BoxGeometry(0.42, 0.42, 0.42)
    const geoVisor = new THREE.BoxGeometry(0.46, 0.1, 0.05)
    const geoSpark = new THREE.SphereGeometry(0.07, 6, 6)
    const matSpark = new THREE.MeshBasicMaterial({ color: 0xffe08a })

    const ray = new THREE.Raycaster()
    const losRay = new THREE.Raycaster()
    const center = new THREE.Vector2(0, 0)
    const fx = []

    const G = {
      state: 'menu', t: 0, hp: 100, ammo: MAG, reloadEnd: 0, lastShot: -1, recoil: 0,
      wave: 1, score: 0, kills: 0, headshots: 0, enemies: [], toSpawn: 0, spawnT: 0, nextWaveAt: 0,
      bannerUntil: 0, banner: '', yaw: 0, pitch: 0, px: 0, pz: 24, keys: {}, mouseDown: false, hudT: 0,
    }

    const waveCount = (w) => 3 + w * 2
    const setBanner = (text, secs) => {
      G.banner = text
      G.bannerUntil = G.t + secs
    }

    function makeEnemy() {
      const group = new THREE.Group()
      const parts = []
      const add = (geo, mat, y, part) => {
        const m = new THREE.Mesh(geo, mat)
        m.position.y = y
        m.userData = { part }
        group.add(m)
        parts.push(m)
        return m
      }
      add(geoBody, matBody, 0.95, 'body')
      add(geoLegs, matBody, 0.22, 'body')
      add(geoHead, matHead, 1.76, 'head')
      const visor = new THREE.Mesh(geoVisor, matVisor)
      visor.position.set(0, 1.78, 0.22)
      group.add(visor)
      return { group, parts }
    }

    function spawnEnemy() {
      for (let i = 0; i < 40; i++) {
        const x = (Math.random() * 2 - 1) * (ARENA - 3)
        const z = (Math.random() * 2 - 1) * (ARENA - 3)
        if (blocked(x, z, 0.7) || Math.hypot(x - G.px, z - G.pz) < 16) continue
        const { group, parts } = makeEnemy()
        group.position.set(x, 0, z)
        const e = {
          group, parts, hp: 100,
          speed: Math.min(4.2, 2.2 + G.wave * 0.15),
          cool: 1 + Math.random(), strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 1 + Math.random() * 2,
        }
        parts.forEach((p) => { p.userData.enemy = e })
        scene.add(group)
        G.enemies.push(e)
        return
      }
    }

    const startReload = () => {
      if (G.reloadEnd || G.ammo === MAG) return
      G.reloadEnd = G.t + RELOAD
      sfx(300, 0.15, 'triangle', 0.03)
    }

    function spark(point) {
      const m = new THREE.Mesh(geoSpark, matSpark)
      m.position.copy(point)
      scene.add(m)
      fx.push({ m, life: 0.15 })
    }

    function hurt(d) {
      G.hp -= d
      if (hurtEl.current) hurtEl.current.style.opacity = '0.6'
      sfx(110, 0.15, 'sawtooth', 0.05)
      if (G.hp <= 0) gameOver()
    }

    function damage(e, amt, head, point) {
      e.hp -= amt
      e.group.scale.setScalar(1.08)
      spark(point)
      if (hitEl.current) {
        hitEl.current.style.opacity = '1'
        hitEl.current.dataset.head = head ? '1' : '0'
      }
      sfx(head ? 900 : 600, 0.06, 'triangle', 0.04)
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
      G.recoil = Math.min(G.recoil + 0.025, 0.12)
      flash.intensity = 2.5
      sfx(190, 0.07, 'square', 0.05)
      ray.setFromCamera(center, camera)
      ray.far = 70
      const targets = [...solids, ...G.enemies.flatMap((e) => e.parts)]
      const hit = ray.intersectObjects(targets, false)[0]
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
        t: 0, hp: 100, ammo: MAG, reloadEnd: 0, lastShot: -1, recoil: 0, wave: 1, score: 0, kills: 0,
        headshots: 0, enemies: [], toSpawn: 0, spawnT: 0, nextWaveAt: 1.5, px: 0, pz: 24, yaw: 0, pitch: 0, keys: {},
      })
      setBanner('Wave 1', 2.2)
    }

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

    // Input
    const onLockChange = () => {
      const locked = document.pointerLockElement === canvas
      if (locked && G.state === 'paused') {
        G.state = 'playing'
        setPhase('playing')
      } else if (!locked && G.state === 'playing') {
        G.state = 'paused'
        G.keys = {}
        G.mouseDown = false
        setPhase('paused')
      }
    }
    const onLockError = () => setNote('Could not capture the mouse. Click the button again.')
    const onMouseMove = (e) => {
      if (document.pointerLockElement !== canvas || G.state !== 'playing') return
      const k = 0.0021 * sensRef.current
      G.yaw -= e.movementX * k
      G.pitch = Math.max(-1.45, Math.min(1.45, G.pitch - e.movementY * k))
    }
    const onMouseDown = (e) => {
      if (e.button === 0 && G.state === 'playing') G.mouseDown = true
    }
    const onMouseUp = () => { G.mouseDown = false }
    const onKeyDown = (e) => {
      if (G.state !== 'playing') return
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft'].includes(e.code)) e.preventDefault()
      G.keys[e.code] = true
      if (e.code === 'KeyR') startReload()
    }
    const onKeyUp = (e) => { G.keys[e.code] = false }
    const noMenu = (e) => e.preventDefault()

    document.addEventListener('pointerlockchange', onLockChange)
    document.addEventListener('pointerlockerror', onLockError)
    document.addEventListener('mousemove', onMouseMove)
    canvas.addEventListener('mousedown', onMouseDown)
    canvas.addEventListener('contextmenu', noMenu)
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

    // Loop
    const dir = new THREE.Vector3()
    const origin = new THREE.Vector3()
    const target = new THREE.Vector3()
    let last = performance.now()
    let raf = 0

    function update(dt) {
      G.t += dt
      const k = G.keys

      // Player movement
      const f = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0)
      const s = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)
      if (f || s) {
        const sp = ((k.ShiftLeft ? 8.5 : 5.5) * dt) / Math.hypot(f, s)
        const sin = Math.sin(G.yaw)
        const cos = Math.cos(G.yaw)
        const dx = (-sin * f + cos * s) * sp
        const dz = (-cos * f - sin * s) * sp
        if (!blocked(G.px + dx, G.pz, 0.4)) G.px += dx
        if (!blocked(G.px, G.pz + dz, 0.4)) G.pz += dz
      }

      // Weapon
      if (G.reloadEnd && G.t >= G.reloadEnd) {
        G.ammo = MAG
        G.reloadEnd = 0
      }
      if (G.mouseDown && !G.reloadEnd && G.t - G.lastShot > 0.12) fire()
      G.recoil = Math.max(0, G.recoil - dt * 0.25)
      flash.intensity = Math.max(0, flash.intensity - dt * 30)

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
          G.spawnT = 0.9
        }
      } else if (!G.nextWaveAt && G.enemies.length === 0) {
        G.score += 150 * G.wave
        G.hp = Math.min(100, G.hp + 25)
        G.ammo = MAG
        G.reloadEnd = 0
        G.wave += 1
        G.nextWaveAt = G.t + 3
        setBanner(`Wave ${G.wave}`, 2.6)
      }

      // Enemies
      const fireEvery = Math.max(0.7, 1.5 - G.wave * 0.05)
      const dmg = 6 + G.wave
      for (const e of G.enemies) {
        const ex = e.group.position.x
        const ez = e.group.position.z
        const dx = G.px - ex
        const dz = G.pz - ez
        const dist = Math.hypot(dx, dz) || 1
        e.group.rotation.y = Math.atan2(dx, dz)
        e.group.scale.lerp(target.set(1, 1, 1), 0.25)

        e.strafeT -= dt
        if (e.strafeT <= 0) {
          e.strafe *= -1
          e.strafeT = 1 + Math.random() * 2
        }
        let mx = 0
        let mz = 0
        if (dist > 10) { mx = dx / dist; mz = dz / dist }
        else if (dist < 5) { mx = -dx / dist; mz = -dz / dist }
        else { mx = (-dz / dist) * e.strafe; mz = (dx / dist) * e.strafe }
        const stepX = mx * e.speed * dt
        const stepZ = mz * e.speed * dt
        if (!blocked(ex + stepX, ez, 0.45)) e.group.position.x += stepX
        if (!blocked(e.group.position.x, ez + stepZ, 0.45)) e.group.position.z += stepZ

        e.cool -= dt
        if (e.cool <= 0 && dist < 28) {
          origin.set(e.group.position.x, 1.5, e.group.position.z)
          dir.set(G.px - origin.x, 1.4 - origin.y, G.pz - origin.z)
          const len = dir.length()
          dir.normalize()
          losRay.set(origin, dir)
          losRay.far = len
          if (losRay.intersectObjects(solids, false).length === 0) {
            e.cool = fireEvery * (0.8 + Math.random() * 0.5)
            sfx(240, 0.08, 'square', 0.02)
            const chance = Math.max(0.14, Math.min(0.55, 0.62 - dist * 0.014))
            if (Math.random() < chance) hurt(dmg)
          } else {
            e.cool = 0.3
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
          fx.splice(i, 1)
        }
      }
      if (hitEl.current) hitEl.current.style.opacity = String(Math.max(0, parseFloat(hitEl.current.style.opacity || '0') - dt * 6))
      if (hurtEl.current) hurtEl.current.style.opacity = String(Math.max(0, parseFloat(hurtEl.current.style.opacity || '0') - dt * 1.5))

      camera.position.set(G.px, 1.6, G.pz)
      camera.rotation.y = G.yaw
      camera.rotation.x = G.pitch + G.recoil
      gun.position.z = -0.5 + G.recoil * 1.5

      if (G.state === 'playing') {
        G.hudT += dt
        if (G.hudT > 0.1) {
          G.hudT = 0
          setHud({
            hp: Math.max(0, Math.round(G.hp)), ammo: G.ammo, reloading: !!G.reloadEnd, wave: G.wave,
            score: Math.round(G.score), kills: G.kills, banner: G.t < G.bannerUntil ? G.banner : '',
          })
        }
      }
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      document.removeEventListener('pointerlockchange', onLockChange)
      document.removeEventListener('pointerlockerror', onLockError)
      document.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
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
          </div>
          {hud.banner && <div className="fps-banner">{hud.banner}</div>}
          <div className="crosshair"><i /><i /><i /><i /></div>
          <div className="fps-bottom">
            <div className="hp"><span style={{ width: `${hud.hp}%` }} /><em>{hud.hp}</em></div>
            <div className="ammo">{hud.reloading ? 'Reloading' : `${hud.ammo} / ${MAG}`}</div>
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
              <p>Bots flood the arena in waves. Clear a wave to heal and reload.</p>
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
            <li><kbd>Shift</kbd> sprint</li>
            <li><kbd>Mouse</kbd> aim, click to fire (hold for auto)</li>
            <li><kbd>R</kbd> reload</li>
            <li><kbd>Esc</kbd> pause</li>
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
