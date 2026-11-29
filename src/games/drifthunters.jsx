import { useEffect, useRef, useState } from 'react'

/* =====================================================================
   Drift Hunters
   Top-down night touge. The car lives in world space, the camera follows
   it, and the track is generated ahead of you, so nothing about the road
   is tied to the screen any more (that mismatch is what used to kill the
   car a moment after the start).

   Score: hold a slide to build points, keep linking slides inside the
   banking window to raise the multiplier (up to x10), bank the chain by
   straightening out. A hard wall hit wipes whatever is still unbanked.
   Checkpoints add time. Run out of time and the run ends.
   ===================================================================== */

// @engine-start
const W = 800
const H = 500
const TAU = Math.PI * 2

const STEP = 16 // distance between centreline samples (px)
const HALF_W = 104 // half the drivable width (px)
const WALL = HALF_W - 3 // car corners may not go past this
const BASE_H = -Math.PI / 2 // the track starts out heading up the screen
const SEP = 500 // minimum gap between unrelated parts of the track
const CELL = 500
const RECENT = 90 // samples treated as "the same stretch" when checking overlap
const SIM_DT = 1 / 120
const START_TIME = 40
const CP_FIRST = 230
const CP_EVERY = 240
const BANK_WINDOW = 1.1
const PX_TO_M = 0.1
const MAX_MULT = 10
const SKID_MAX = 700
const START_IDX = 8

const CAR = {
  vmax: 700,
  engine: 560,
  brake: 980,
  rev: 330,
  revMax: 170,
  drag: 0.22,
  roll: 38,
  handDrag: 140,
  grip: 1700,
}
const CORNERS = [[-10, -22], [10, -22], [-10, 22], [10, 22]] // [right, forward]

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

function mulberry32(a) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/* ---------------------------------------------------------------- track */

function createTrack(seed) {
  const rnd = mulberry32(seed)
  const pts = [{ x: 0, y: 0, h: BASE_H }]
  const grid = new Map()
  let segCount = 0

  const register = (i) => {
    const k = `${Math.floor(pts[i].x / CELL)},${Math.floor(pts[i].y / CELL)}`
    const bucket = grid.get(k)
    if (bucket) bucket.push(i)
    else grid.set(k, [i])
  }
  register(0)

  // Curvature eases in and out of every bend (average of this ramp is 0.75).
  const profile = (u) => Math.min(smooth(u / 0.25), smooth((1 - u) / 0.25))

  const simulate = (seg, from) => {
    const n = Math.max(2, Math.round(seg.len / STEP))
    const out = []
    let { x, y, h } = from
    for (let i = 0; i < n; i++) {
      h += seg.k * profile((i + 0.5) / n) * STEP
      x += Math.cos(h) * STEP
      y += Math.sin(h) * STEP
      out.push({ x, y, h })
    }
    return out
  }

  // Would this stretch of road run into an older, unrelated part of the track?
  const hits = (list, lastIdx) => {
    for (let j = 0; j < list.length; j += 2) {
      const p = list[j]
      const cx = Math.floor(p.x / CELL)
      const cy = Math.floor(p.y / CELL)
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const bucket = grid.get(`${gx},${gy}`)
          if (!bucket) continue
          for (let b = 0; b < bucket.length; b++) {
            const idx = bucket[b]
            if (idx > lastIdx - RECENT) continue
            const dx = pts[idx].x - p.x
            const dy = pts[idx].y - p.y
            if (dx * dx + dy * dy < SEP * SEP) return true
          }
        }
      }
    }
    return false
  }

  const plan = (lastH) => {
    const off = lastH - BASE_H // how far the road has wandered from "north"
    if (rnd() < 0.28) return { len: 280 + rnd() * 520, k: 0 }
    const limit = 2.2
    let dir = rnd() < 0.5 ? -1 : 1
    if (off > 0.9) dir = -1
    else if (off < -0.9) dir = 1
    let ang = rnd() < 0.2 ? 1.5 + rnd() * 0.8 : 0.45 + rnd() * 0.85
    if (limit - dir * off < 0.3) dir = -dir
    ang = Math.min(ang, limit - dir * off)
    const tighten = lerp(1, 0.82, Math.min(1, pts.length / 4000))
    const rad = (ang > 1.4 ? 300 + rnd() * 140 : 340 + rnd() * 620) * tighten
    const radius = Math.max(300, rad)
    return { len: (ang * radius) / 0.75, k: dir / radius }
  }

  const extend = (minLen) => {
    while (pts.length < minLen) {
      const last = pts[pts.length - 1]
      let seg = segCount === 0 ? { len: 800, k: 0 } : plan(last.h)
      let list = simulate(seg, last)
      let tries = 0
      while (segCount > 0 && tries < 8 && hits(list, pts.length - 1)) {
        seg = plan(last.h)
        list = simulate(seg, last)
        tries++
      }
      if (tries >= 8 && hits(list, pts.length - 1)) list = simulate({ len: 320, k: 0 }, last)
      segCount++
      for (let i = 0; i < list.length; i++) {
        pts.push(list[i])
        register(pts.length - 1)
      }
    }
  }

  return { pts, extend }
}

// Where is a world point relative to the centreline? lat > 0 means right of it.
function project(track, px, py, hint) {
  const pts = track.pts
  const top = pts.length - 2
  const h0 = Math.min(Math.max(hint, 0), top)
  const lo = Math.max(0, h0 - 14)
  const hi = Math.min(top, h0 + 14)
  let bi = lo
  let bt = 0
  let bd = Infinity
  for (let i = lo; i <= hi; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    let t = ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy)
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const ex = a.x + dx * t - px
    const ey = a.y + dy * t - py
    const d = ex * ex + ey * ey
    if (d < bd) {
      bd = d
      bi = i
      bt = t
    }
  }
  const a = pts[bi]
  const b = pts[bi + 1]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const tx = dx / len
  const ty = dy / len
  const nx = -ty
  const ny = tx
  const cx = a.x + dx * bt
  const cy = a.y + dy * bt
  return { i: bi, f: bi + bt, lat: (px - cx) * nx + (py - cy) * ny, tx, ty, nx, ny }
}

/* ------------------------------------------------------------------ car */

function placeCar(c, track, idx) {
  const p = track.pts[idx]
  c.x = p.x
  c.y = p.y
  c.h = p.h
  c.vx = 0
  c.vy = 0
  c.w = 0
  c.steer = 0
  c.grip = 1
  c.idxI = idx
  c.idxF = idx
}

function newCar(track) {
  const c = {
    x: 0, y: 0, h: BASE_H, vx: 0, vy: 0, w: 0, steer: 0, grip: 1,
    vf: 0, vl: 0, beta: 0, speed: 0, idxI: START_IDX, idxF: START_IDX,
    lat: 0, tx: 0, ty: -1, impact: 0, touch: false, hitX: 0, hitY: 0,
  }
  placeCar(c, track, START_IDX)
  return c
}

function collide(c, track) {
  c.impact = 0
  c.touch = false
  for (let pass = 0; pass < 2; pass++) {
    const fx = Math.cos(c.h)
    const fy = Math.sin(c.h)
    const rx = -fy
    const ry = fx
    let worst = null
    for (let k = 0; k < CORNERS.length; k++) {
      const px = c.x + rx * CORNERS[k][0] + fx * CORNERS[k][1]
      const py = c.y + ry * CORNERS[k][0] + fy * CORNERS[k][1]
      const pr = project(track, px, py, c.idxI)
      const over = Math.abs(pr.lat) - WALL
      if (over > 0 && (!worst || over > worst.over)) worst = { over, pr, px, py }
    }
    if (!worst) break
    const s = worst.pr.lat < 0 ? -1 : 1
    const nx = worst.pr.nx * s // points out of the track, into the barrier
    const ny = worst.pr.ny * s
    c.x -= nx * (worst.over + 0.5)
    c.y -= ny * (worst.over + 0.5)
    const vn = c.vx * nx + c.vy * ny
    if (vn > 0) {
      c.impact = Math.max(c.impact, vn)
      c.vx -= 1.25 * vn * nx
      c.vy -= 1.25 * vn * ny
      const fr = clamp(0.04 + vn * 0.0006, 0, 0.3)
      c.vx *= 1 - fr
      c.vy *= 1 - fr
      // Swing the nose round to run along the barrier instead of into it.
      const sg = worst.pr.tx * fx + worst.pr.ty * fy >= 0 ? 1 : -1
      const tx = worst.pr.tx * sg
      const ty = worst.pr.ty * sg
      const ang = Math.atan2(fx * ty - fy * tx, fx * tx + fy * ty)
      c.h += ang * clamp(0.1 + vn * 0.0012, 0, 0.55)
      c.w *= 0.6
    }
    c.touch = true
    c.hitX = worst.px
    c.hitY = worst.py
  }
}

function stepCar(c, inp, dt, track) {
  const fx = Math.cos(c.h)
  const fy = Math.sin(c.h)
  const rx = -fy
  const ry = fx
  let vf = c.vx * fx + c.vy * fy
  let vl = c.vx * rx + c.vy * ry
  const beta = vf > 20 ? Math.abs(Math.atan2(vl, vf)) : 0

  // Digital keys are eased into analogue steering.
  const want = inp.steer
  const slew = (want * c.steer >= 0 && Math.abs(want) >= Math.abs(c.steer) ? 5.5 : 9) * dt
  c.steer += clamp(want - c.steer, -slew, slew)

  // Tyre grip: handbrake and hard power-on cornering break it loose, and a
  // slide that is already going on throttle is slow to recover.
  let base = 1
  if (inp.hand) base = 0.3
  else if (inp.gas > 0.55 && Math.abs(c.steer) > 0.5 && vf > 300) base = 0.42
  if (!inp.hand && beta > 0.22 && inp.gas > 0.4 && vf > 180) base = Math.min(base, 0.45)
  const rate = base < c.grip ? 16 : beta > 0.22 ? 1.1 : 7
  c.grip += (base - c.grip) * (1 - Math.exp(-rate * dt))

  // Forward speed.
  let thrust = 0
  if (inp.gas > 0 && !inp.brake) {
    thrust = CAR.engine * inp.gas * Math.max(0, 1 - Math.pow(Math.max(vf, 0) / CAR.vmax, 2))
    thrust *= 0.7 + 0.3 * c.grip
  }
  let decel = CAR.drag * Math.abs(vf) + (Math.abs(vf) > 1 ? CAR.roll : 0)
  if (inp.brake) {
    if (vf > 15) decel += CAR.brake
    else thrust = -CAR.rev * (1 - Math.min(1, Math.max(-vf, 0) / CAR.revMax))
  }
  if (inp.hand) decel += CAR.handDrag
  vf += thrust * dt
  const dv = Math.min(Math.abs(vf), decel * dt)
  vf -= vf >= 0 ? dv : -dv

  // Sideways grip.
  const maxLat = CAR.grip * c.grip
  const gain = 10 * (0.3 + 0.7 * c.grip)
  const aLat = clamp(vl * gain, -maxLat, maxLat)
  const vl0 = vl
  vl -= clamp(aLat * dt, -Math.abs(vl), Math.abs(vl))
  if (vf > 0) {
    // Tyres turn the slide into forward drive instead of just scrubbing it off,
    // so a drift keeps most of its speed.
    const keep = vf * vf + vl0 * vl0
    const lose = vf * vf + vl * vl
    vf = Math.sqrt(Math.max(0, lerp(lose, keep, 0.6) - vl * vl))
  }

  // Yaw: steering, plus the nose being pulled round towards where the car is going.
  const dir = vf >= 0 ? 1 : -1
  const auth = clamp(Math.abs(vf) / 110, 0, 1)
  const yawMax = lerp(2.9, 1.9, clamp(Math.abs(vf) / CAR.vmax, 0, 1)) * (inp.hand ? 1.3 : 1)
  let wT = c.steer * yawMax * auth * dir
  if (vf > 40) wT += Math.atan2(vl, vf) * (inp.hand ? 0.9 : 1.5) * (1 + Math.max(0, beta - 0.7) * 2)
  c.w += (wT - c.w) * (1 - Math.exp(-13 * dt))

  c.vx = vf * fx + vl * rx
  c.vy = vf * fy + vl * ry
  c.h += c.w * dt
  c.x += c.vx * dt
  c.y += c.vy * dt

  const pr = project(track, c.x, c.y, c.idxI)
  c.idxI = pr.i
  collide(c, track)

  const f2x = Math.cos(c.h)
  const f2y = Math.sin(c.h)
  c.vf = c.vx * f2x + c.vy * f2y
  c.vl = c.vx * -f2y + c.vy * f2x
  c.speed = Math.hypot(c.vx, c.vy)
  c.beta = c.vf > 20 ? Math.abs(Math.atan2(c.vl, c.vf)) : 0
  const p2 = project(track, c.x, c.y, c.idxI)
  c.idxI = p2.i
  c.idxF = p2.f
  c.lat = p2.lat
  c.tx = p2.tx
  c.ty = p2.ty
}

/* ------------------------------------------------------------ simulation */

function newSim(seed) {
  const track = createTrack(seed)
  track.extend(300)
  const car = newCar(track)
  return {
    seed, track, car,
    status: 'ready', // ready | countdown | running | paused | over
    pausedFrom: 'running',
    clock: 0, t: 0,
    timeLeft: START_TIME,
    countdown: 3.4,
    goFlash: 0,
    score: 0, pending: 0, mult: 1,
    drifting: false, dHold: 0, dLost: 0, bankT: 0,
    bestChain: 0, cp: 0, wrong: 0,
    over: false, handled: false, reduce: false,
    shake: 0,
    cam: { x: car.x, y: car.y - 60, z: 1.2 },
    msgs: [], parts: [], sparks: [],
    skids: new Float32Array(SKID_MAX * 4), skidN: 0, skidHead: 0,
    lastSkid: [null, null],
  }
}

function say(S, text, color, size = 26, life = 1.6) {
  S.msgs.push({ text, color, size, life, age: 0 })
  if (S.msgs.length > 4) S.msgs.shift()
}

function bankNow(S, quiet) {
  if (S.pending > 0) {
    const got = Math.round(S.pending * S.mult)
    S.score += got
    S.bestChain = Math.max(S.bestChain, got)
    if (!quiet) say(S, `+${got.toLocaleString()} banked`, '#39ff14', 24, 1.5)
  }
  S.pending = 0
  S.mult = 1
  S.drifting = false
  S.dHold = 0
  S.dLost = 0
  S.bankT = 0
}

function loseChain(S) {
  if (S.pending > 0) say(S, 'Combo lost', '#ef4444', 28, 1.4)
  S.pending = 0
  S.mult = 1
  S.drifting = false
  S.dHold = 0
  S.dLost = 0
  S.bankT = 0
}

function recoverCar(S) {
  if (S.status !== 'running') return
  const c = S.car
  const idx = Math.max(START_IDX, Math.floor(c.idxF))
  placeCar(c, S.track, idx)
  S.timeLeft = Math.max(0.5, S.timeLeft - 4)
  loseChain(S)
  S.lastSkid = [null, null]
  say(S, 'Back on track  -4s', '#f2c230', 22, 1.3)
}

function stepSim(S, inp, dt) {
  if (S.status === 'countdown') {
    S.countdown -= dt
    if (S.countdown <= 0) {
      S.status = 'running'
      S.goFlash = 0.9
    }
    return
  }
  if (S.status !== 'running') return

  const c = S.car
  S.clock += dt
  S.goFlash = Math.max(0, S.goFlash - dt)
  S.timeLeft -= dt
  S.track.extend(Math.ceil(c.idxF) + 170)
  stepCar(c, inp, dt, S.track)

  // Barrier contact.
  if (c.impact > 40) {
    S.shake = Math.min(1, Math.max(S.shake, c.impact / 380))
    const n = clamp(Math.floor(c.impact / 18), 2, 16)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU
      const v = 80 + Math.random() * 240
      S.sparks.push({ x: c.hitX, y: c.hitY, vx: Math.cos(a) * v + c.vx * 0.3, vy: Math.sin(a) * v + c.vy * 0.3, age: 0, life: 0.25 + Math.random() * 0.3 })
    }
  } else if (c.touch && c.speed > 120 && Math.random() < 0.35) {
    S.sparks.push({ x: c.hitX, y: c.hitY, vx: c.vx * 0.2 + (Math.random() - 0.5) * 120, vy: c.vy * 0.2 + (Math.random() - 0.5) * 120, age: 0, life: 0.2 + Math.random() * 0.2 })
  }
  if (c.impact > 150) loseChain(S)

  // Drift scoring.
  const ok = c.vf > 130 && c.speed > 170 && c.beta < 1.5 && c.beta > (S.drifting ? 0.14 : 0.22)
  if (ok) {
    S.dHold += dt
    S.dLost = 0
  } else {
    S.dLost += dt
    if (!S.drifting) S.dHold = Math.max(0, S.dHold - dt * 3)
  }
  if (!S.drifting && S.dHold >= 0.2) {
    S.drifting = true
    S.bankT = 0
  }
  if (S.drifting && S.dLost > 0.12) {
    S.drifting = false
    S.dHold = 0
    S.bankT = BANK_WINDOW
  }
  if (S.drifting && ok) {
    S.pending += c.speed * c.beta * 57.2958 * 0.06 * dt
    S.mult = Math.min(MAX_MULT, 1 + Math.floor(S.pending / 500))
  } else if (!S.drifting && S.bankT > 0) {
    S.bankT -= dt
    if (S.bankT <= 0) bankNow(S, false)
  }

  // Checkpoints.
  const nextCp = CP_FIRST + S.cp * CP_EVERY
  if (c.idxF >= nextCp) {
    const bonus = Math.max(6, 15 - 0.6 * S.cp)
    S.cp++
    S.timeLeft += bonus
    S.score += 250 + 50 * (S.cp - 1)
    say(S, `Checkpoint ${S.cp}  +${Math.round(bonus)}s`, '#39ff14', 28, 1.8)
  }

  // Wrong way round.
  if (c.vx * c.tx + c.vy * c.ty < -80) S.wrong += dt
  else S.wrong = Math.max(0, S.wrong - dt * 2)

  if (S.timeLeft <= 0) {
    S.timeLeft = 0
    bankNow(S, true)
    S.status = 'over'
    S.over = true
  }
}

// Per-frame visuals: camera, particles, skid marks, messages.
function advanceFx(S, inp, dt) {
  const c = S.car
  const cam = S.cam
  S.t += dt
  S.shake *= Math.exp(-6 * dt)

  const a = 1 - Math.exp(-8 * dt)
  cam.x += (c.x + c.vx * 0.32 - cam.x) * a
  cam.y += (c.y + c.vy * 0.32 - cam.y) * a
  cam.z += (lerp(1.2, 0.8, clamp(c.speed / CAR.vmax, 0, 1)) - cam.z) * (1 - Math.exp(-2.5 * dt))

  for (let i = S.msgs.length - 1; i >= 0; i--) {
    S.msgs[i].age += dt
    if (S.msgs[i].age >= S.msgs[i].life) S.msgs.splice(i, 1)
  }

  if (S.status === 'running') {
    const slide = c.speed > 90 && (c.beta > 0.17 || (inp.hand && c.speed > 120))
    if (slide) {
      const fx = Math.cos(c.h)
      const fy = Math.sin(c.h)
      const power = clamp(c.beta * 1.6, 0.25, 1)
      for (let k = 0; k < 2; k++) {
        const lx = k === 0 ? -9.5 : 9.5
        const wx = c.x + fx * 16 - fy * lx
        const wy = c.y + fy * 16 + fx * lx
        if (Math.random() < power * 0.9) {
          S.parts.push({
            x: wx + (Math.random() - 0.5) * 3, y: wy + (Math.random() - 0.5) * 3,
            vx: c.vx * 0.12 + (Math.random() - 0.5) * 30, vy: c.vy * 0.12 + (Math.random() - 0.5) * 30,
            age: 0, life: 0.7 + Math.random() * 0.6, r: 5 + Math.random() * 3, g: 16 + Math.random() * 12, a: 0.34 * power,
          })
        }
        const last = S.lastSkid[k]
        if (last) {
          const dx = wx - last.x
          const dy = wy - last.y
          if (dx * dx + dy * dy < 1600) {
            const o = S.skidHead * 4
            S.skids[o] = last.x
            S.skids[o + 1] = last.y
            S.skids[o + 2] = wx
            S.skids[o + 3] = wy
            S.skidHead = (S.skidHead + 1) % SKID_MAX
            S.skidN = Math.min(SKID_MAX, S.skidN + 1)
          }
        }
        S.lastSkid[k] = { x: wx, y: wy }
      }
      if (S.parts.length > 260) S.parts.splice(0, S.parts.length - 260)
    } else {
      S.lastSkid[0] = null
      S.lastSkid[1] = null
    }
  }

  for (let i = S.parts.length - 1; i >= 0; i--) {
    const p = S.parts[i]
    p.age += dt
    if (p.age >= p.life) {
      S.parts[i] = S.parts[S.parts.length - 1]
      S.parts.pop()
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vx *= Math.exp(-2 * dt)
    p.vy *= Math.exp(-2 * dt)
    p.r += p.g * dt
  }
  for (let i = S.sparks.length - 1; i >= 0; i--) {
    const p = S.sparks[i]
    p.age += dt
    if (p.age >= p.life) {
      S.sparks[i] = S.sparks[S.sparks.length - 1]
      S.sparks.pop()
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vx *= Math.exp(-3 * dt)
    p.vy *= Math.exp(-3 * dt)
  }
}

/* -------------------------------------------------------------- drawing */

const FONT = '"Chakra Petch","Segoe UI",system-ui,sans-serif'
const MULT_COLORS = ['#7dd3fc', '#7dd3fc', '#39ff14', '#39ff14', '#f2c230', '#f2c230', '#f2c230', '#ff7a1a', '#ff7a1a', '#ff3b5c']
const TREE_BASE = ['#0e2a1b', '#10302a', '#1d1a35', '#17301a']
const TREE_HI = ['#17452c', '#174a42', '#2e2a55', '#24491f']
const TREES = []

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function makeGroundPattern(ctx) {
  if (typeof document === 'undefined') return null
  const cv = document.createElement('canvas')
  cv.width = 256
  cv.height = 256
  const g = cv.getContext('2d')
  if (!g) return null
  const r = mulberry32(11)
  g.fillStyle = '#0a1511'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 26; i++) {
    const x = r() * 256
    const y = r() * 256
    const rad = 30 + r() * 50
    for (let ox = -256; ox <= 256; ox += 256) {
      for (let oy = -256; oy <= 256; oy += 256) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
        gr.addColorStop(0, 'rgba(22,52,36,0.38)')
        gr.addColorStop(1, 'rgba(22,52,36,0)')
        g.fillStyle = gr
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
      }
    }
  }
  const specks = ['#0d1d16', '#08120d', '#102319', '#14291f']
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = specks[Math.floor(r() * 4)]
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2)
  }
  return ctx.createPattern(cv, 'repeat')
}

function stripPath(ctx, pts, i0, i1, a, b) {
  ctx.beginPath()
  for (let i = i0; i <= i1; i++) {
    const p = pts[i]
    const x = p.x - Math.sin(p.h) * a
    const y = p.y + Math.cos(p.h) * a
    if (i === i0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  for (let i = i1; i >= i0; i--) {
    const p = pts[i]
    ctx.lineTo(p.x - Math.sin(p.h) * b, p.y + Math.cos(p.h) * b)
  }
  ctx.closePath()
}

function linePath(ctx, pts, i0, i1, lat) {
  for (let i = i0; i <= i1; i++) {
    const p = pts[i]
    const x = p.x - Math.sin(p.h) * lat
    const y = p.y + Math.cos(p.h) * lat
    if (i === i0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
}

function drawRoad(ctx, pts, i0, i1) {
  // Gravel shoulder, asphalt, worn line.
  stripPath(ctx, pts, i0, i1, -(HALF_W + 44), HALF_W + 44)
  ctx.fillStyle = '#111820'
  ctx.fill()
  stripPath(ctx, pts, i0, i1, -(HALF_W - 14), HALF_W - 14)
  ctx.fillStyle = '#2b3240'
  ctx.fill()
  stripPath(ctx, pts, i0, i1, -34, 34)
  ctx.fillStyle = 'rgba(52,60,75,0.5)'
  ctx.fill()

  // Kerbs.
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath()
    for (let i = i0; i < i1; i++) {
      if (((i >> 1) & 1) === 0 !== (pass === 0)) continue
      const p = pts[i]
      const q = pts[i + 1]
      for (let s = -1; s <= 1; s += 2) {
        const a = s * (HALF_W - 14)
        const b = s * HALF_W
        ctx.moveTo(p.x - Math.sin(p.h) * a, p.y + Math.cos(p.h) * a)
        ctx.lineTo(p.x - Math.sin(p.h) * b, p.y + Math.cos(p.h) * b)
        ctx.lineTo(q.x - Math.sin(q.h) * b, q.y + Math.cos(q.h) * b)
        ctx.lineTo(q.x - Math.sin(q.h) * a, q.y + Math.cos(q.h) * a)
        ctx.closePath()
      }
    }
    ctx.fillStyle = pass === 0 ? '#d7263d' : '#e9edf4'
    ctx.fill()
  }

  // Edge paint and centre dashes.
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(232,237,245,0.5)'
  ctx.lineWidth = 3
  ctx.beginPath()
  linePath(ctx, pts, i0, i1, -(HALF_W - 22))
  linePath(ctx, pts, i0, i1, HALF_W - 22)
  ctx.stroke()
  ctx.setLineDash([20, 28])
  ctx.lineDashOffset = (i0 * STEP) % 48
  ctx.strokeStyle = 'rgba(232,237,245,0.55)'
  ctx.beginPath()
  linePath(ctx, pts, i0, i1, 0)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.lineDashOffset = 0
}

function drawRails(ctx, pts, i0, i1) {
  const cols = ['#a3adbf', '#f2c230', '#14171c']
  ctx.lineCap = 'butt'
  ctx.strokeStyle = '#080a0e'
  ctx.lineWidth = 13
  ctx.beginPath()
  linePath(ctx, pts, i0, i1, -(HALF_W + 5))
  linePath(ctx, pts, i0, i1, HALF_W + 5)
  ctx.stroke()
  ctx.lineWidth = 7
  for (let col = 0; col < 3; col++) {
    ctx.beginPath()
    for (let i = i0; i < i1; i++) {
      const p = pts[i]
      const q = pts[i + 1]
      const k = (q.h - p.h) / STEP
      for (let s = -1; s <= 1; s += 2) {
        const outer = (k > 0 && s < 0) || (k < 0 && s > 0)
        let ci = 0
        if (outer && Math.abs(k) > 0.0017) ci = ((i >> 1) & 1) === 0 ? 1 : 2
        if (ci !== col) continue
        const a = s * (HALF_W + 5)
        ctx.moveTo(p.x - Math.sin(p.h) * a, p.y + Math.cos(p.h) * a)
        ctx.lineTo(q.x - Math.sin(q.h) * a, q.y + Math.cos(q.h) * a)
      }
    }
    ctx.strokeStyle = cols[col]
    ctx.stroke()
  }
  // Reflector posts.
  ctx.fillStyle = '#ffb020'
  ctx.beginPath()
  for (let i = i0 - (i0 % 4) + 4; i <= i1; i += 4) {
    const p = pts[i]
    for (let s = -1; s <= 1; s += 2) {
      const a = s * (HALF_W + 1.5)
      const x = p.x - Math.sin(p.h) * a
      const y = p.y + Math.cos(p.h) * a
      ctx.moveTo(x + 2.4, y)
      ctx.arc(x, y, 2.4, 0, TAU)
    }
  }
  ctx.fill()
}

function drawGates(ctx, S, pts, i0, i1) {
  // Start line.
  if (START_IDX + 4 >= i0 && START_IDX + 4 <= i1) {
    const p = pts[START_IDX + 4]
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.h)
    for (let r = 0; r < 2; r++) {
      for (let j = 0; j < 13; j++) {
        ctx.fillStyle = (r + j) % 2 ? '#e9edf4' : '#0c0f14'
        ctx.fillRect(-8 + r * 8, -HALF_W + 14 + j * 14, 8, 14)
      }
    }
    ctx.restore()
  }
  // Next checkpoint.
  const next = CP_FIRST + S.cp * CP_EVERY
  if (next >= i0 && next <= i1) {
    const p = pts[next]
    const lx = p.x + Math.sin(p.h) * HALF_W
    const ly = p.y - Math.cos(p.h) * HALF_W
    const rx = p.x - Math.sin(p.h) * HALF_W
    const ry = p.y + Math.cos(p.h) * HALF_W
    ctx.save()
    ctx.shadowColor = '#39ff14'
    ctx.shadowBlur = 22
    ctx.strokeStyle = '#39ff14'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(lx, ly)
    ctx.lineTo(rx, ry)
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#0c0f14'
    ctx.strokeStyle = '#39ff14'
    ctx.lineWidth = 3
    for (const [x, y] of [[lx, ly], [rx, ry]]) {
      ctx.beginPath()
      ctx.arc(x, y, 8, 0, TAU)
      ctx.fill()
      ctx.stroke()
    }
  }
}

function collectTrees(pts, i0, i1) {
  TREES.length = 0
  for (let i = i0 - (i0 % 3) + 3; i <= i1; i += 3) {
    const p = pts[i]
    for (let s = -1; s <= 1; s += 2) {
      if (hash2(i, s * 7 + 3) < 0.2) continue
      const lat = HALF_W + 62 + hash2(i, s * 13 + 5) * 120 + (i % 5 === 0 ? 110 : 0)
      const j = (hash2(i, s * 19 + 1) - 0.5) * 24
      const r = 15 + hash2(i, s * 23 + 9) * 17
      const ci = Math.floor(hash2(i, s * 29 + 2) * 4)
      const x = p.x - Math.sin(p.h) * s * lat + Math.cos(p.h) * j
      const y = p.y + Math.cos(p.h) * s * lat + Math.sin(p.h) * j
      TREES.push(x, y, r, ci)
    }
  }
}

function drawCar(ctx, S, inp) {
  const c = S.car
  const glow = S.drifting ? MULT_COLORS[S.mult - 1] : null

  // Soft shadow on the road.
  ctx.save()
  ctx.translate(c.x + 4, c.y + 6)
  ctx.rotate(c.h + Math.PI / 2)
  ctx.fillStyle = 'rgba(0,0,0,0.38)'
  rr(ctx, -12, -24, 24, 50, 8)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(c.x, c.y)
  ctx.rotate(c.h + Math.PI / 2)

  // Headlight beams.
  if (S.status !== 'over') {
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createLinearGradient(0, -22, 0, -300)
    g.addColorStop(0, 'rgba(255,240,200,0.26)')
    g.addColorStop(1, 'rgba(255,240,200,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(-9, -22)
    ctx.lineTo(9, -22)
    ctx.lineTo(86, -300)
    ctx.lineTo(-86, -300)
    ctx.closePath()
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }

  // Wheels (the fronts follow the steering).
  const lock = c.steer * 0.5
  const wheels = [[-11.5, -14, lock], [11.5, -14, lock], [-11.5, 15, 0], [11.5, 15, 0]]
  ctx.fillStyle = '#090b0e'
  for (let i = 0; i < 4; i++) {
    ctx.save()
    ctx.translate(wheels[i][0], wheels[i][1])
    ctx.rotate(wheels[i][2])
    ctx.fillRect(-3, -5.5, 6, 11)
    ctx.restore()
  }

  // Body.
  ctx.save()
  if (glow) {
    ctx.shadowColor = glow
    ctx.shadowBlur = 20
  }
  const body = ctx.createLinearGradient(-10, 0, 10, 0)
  body.addColorStop(0, '#ff9a2e')
  body.addColorStop(0.5, '#ff7a14')
  body.addColorStop(1, '#d9560a')
  ctx.fillStyle = body
  rr(ctx, -10.5, -23, 21, 46, 7)
  ctx.fill()
  ctx.restore()

  // Stripes, glass, spoiler.
  ctx.fillStyle = '#f4f6fb'
  ctx.fillRect(-3.5, -23, 2, 13)
  ctx.fillRect(1.5, -23, 2, 13)
  ctx.fillStyle = '#0c1420'
  rr(ctx, -7.5, -9, 15, 19, 4)
  ctx.fill()
  ctx.fillStyle = '#1d3250'
  ctx.beginPath()
  ctx.moveTo(-6.5, -8)
  ctx.lineTo(6.5, -8)
  ctx.lineTo(5.5, -2)
  ctx.lineTo(-5.5, -2)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#15171c'
  ctx.fillRect(-11.5, 19, 23, 3.5)
  ctx.fillRect(-8, 15, 2, 5)
  ctx.fillRect(6, 15, 2, 5)

  // Lights.
  ctx.fillStyle = '#fff7d6'
  ctx.fillRect(-8.5, -24, 4.5, 2.5)
  ctx.fillRect(4, -24, 4.5, 2.5)
  const braking = inp.brake || (inp.hand && c.speed > 60)
  ctx.fillStyle = braking ? '#ff5560' : '#a01622'
  if (braking) {
    ctx.shadowColor = '#ff2d3a'
    ctx.shadowBlur = 10
  }
  ctx.fillRect(-9, 21.5, 5.5, 2)
  ctx.fillRect(3.5, 21.5, 5.5, 2)
  ctx.restore()
}

function drawScene(ctx, S, pat, dpr, inp) {
  const c = S.car
  const cam = S.cam
  const pts = S.track.pts
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = '#07100d'
  ctx.fillRect(0, 0, W, H)

  ctx.save()
  const shk = S.reduce ? 0 : S.shake
  ctx.translate(W / 2 + (Math.random() - 0.5) * shk * 12, H / 2 + (Math.random() - 0.5) * shk * 12)
  ctx.scale(cam.z, cam.z)
  ctx.translate(-cam.x, -cam.y)
  const vw = W / cam.z / 2 + 80
  const vh = H / cam.z / 2 + 80
  if (pat) {
    ctx.fillStyle = pat
    ctx.fillRect(cam.x - vw, cam.y - vh, vw * 2, vh * 2)
  }

  const ci = clamp(Math.floor(c.idxF), 0, pts.length - 2)
  const i0 = Math.max(0, ci - 40)
  const i1 = Math.min(pts.length - 1, ci + 62)

  drawRoad(ctx, pts, i0, i1)
  drawRails(ctx, pts, i0, i1)
  drawGates(ctx, S, pts, i0, i1)

  // Skid marks.
  if (S.skidN > 0) {
    ctx.strokeStyle = 'rgba(4,5,7,0.45)'
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let k = 0; k < S.skidN; k++) {
      const o = k * 4
      const x1 = S.skids[o]
      const y1 = S.skids[o + 1]
      if (Math.abs(x1 - cam.x) > vw || Math.abs(y1 - cam.y) > vh) continue
      ctx.moveTo(x1, y1)
      ctx.lineTo(S.skids[o + 2], S.skids[o + 3])
    }
    ctx.stroke()
    ctx.lineCap = 'butt'
  }

  // Tree shadows, smoke, car, sparks, then canopies on top.
  collectTrees(pts, i0, i1)
  ctx.fillStyle = 'rgba(0,0,0,0.32)'
  ctx.beginPath()
  for (let t = 0; t < TREES.length; t += 4) {
    const r = TREES[t + 2]
    ctx.moveTo(TREES[t] + 8 + r, TREES[t + 1] + 10)
    ctx.arc(TREES[t] + 8, TREES[t + 1] + 10, r, 0, TAU)
  }
  ctx.fill()

  ctx.fillStyle = '#e6e9ef'
  for (let i = 0; i < S.parts.length; i++) {
    const p = S.parts[i]
    ctx.globalAlpha = p.a * (1 - p.age / p.life)
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r, 0, TAU)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  drawCar(ctx, S, inp)

  if (S.sparks.length) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#ffb347'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i < S.sparks.length; i++) {
      const p = S.sparks[i]
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03)
    }
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }

  for (let t = 0; t < TREES.length; t += 4) {
    const x = TREES[t]
    const y = TREES[t + 1]
    const r = TREES[t + 2]
    const ti = TREES[t + 3]
    ctx.fillStyle = TREE_BASE[ti]
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fill()
    ctx.fillStyle = TREE_HI[ti]
    ctx.beginPath()
    ctx.arc(x - r * 0.22, y - r * 0.22, r * 0.62, 0, TAU)
    ctx.fill()
  }
  ctx.restore()

  // Vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.95)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, W, H)

  if (S.status !== 'ready') drawHud(ctx, S)
}

function txt(ctx, s, x, y, size, color, align = 'center', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(0,0,0,0.7)'
  ctx.strokeText(s, x, y)
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}

function drawHud(ctx, S) {
  const c = S.car
  const running = S.status === 'running' || S.status === 'paused'

  // Time.
  if (running || S.status === 'over') {
    const low = S.timeLeft <= 10
    const flash = S.timeLeft <= 5 && Math.floor(S.t * 4) % 2 === 0
    ctx.fillStyle = 'rgba(8,11,15,0.74)'
    rr(ctx, W / 2 - 72, 10, 144, 52, 8)
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = low ? '#ef4444' : 'rgba(57,255,20,0.55)'
    ctx.stroke()
    txt(ctx, 'Time', W / 2, 24, 11, '#8b919c', 'center', 600)
    txt(ctx, S.timeLeft.toFixed(1), W / 2, 45, 28, low ? (flash ? '#ffffff' : '#ef4444') : '#e8eef7')
  }

  // Checkpoint progress.
  if (running) {
    const prev = S.cp === 0 ? START_IDX : CP_FIRST + (S.cp - 1) * CP_EVERY
    const next = CP_FIRST + S.cp * CP_EVERY
    const frac = clamp((c.idxF - prev) / (next - prev), 0, 1)
    const left = Math.max(0, Math.round((next - c.idxF) * STEP * PX_TO_M))
    ctx.fillStyle = 'rgba(8,11,15,0.74)'
    rr(ctx, 12, 10, 190, 52, 8)
    ctx.fill()
    txt(ctx, `Checkpoint ${S.cp + 1}`, 24, 25, 14, '#e8eef7', 'left')
    txt(ctx, `${left} m`, 190, 25, 14, '#39ff14', 'right')
    ctx.fillStyle = '#1b212b'
    ctx.fillRect(24, 43, 166, 6)
    ctx.fillStyle = '#39ff14'
    ctx.fillRect(24, 43, 166 * frac, 6)
  }

  // Speedometer.
  if (running) {
    const cx = W - 78
    const cy = H - 66
    const frac = clamp(c.speed / CAR.vmax, 0, 1)
    const a0 = Math.PI * 0.75
    ctx.lineCap = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = 'rgba(20,26,34,0.85)'
    ctx.beginPath()
    ctx.arc(cx, cy, 46, a0, a0 + Math.PI * 1.5)
    ctx.stroke()
    if (frac > 0.01) {
      ctx.strokeStyle = frac < 0.6 ? '#39ff14' : frac < 0.85 ? '#f2c230' : '#ef4444'
      ctx.beginPath()
      ctx.arc(cx, cy, 46, a0, a0 + Math.PI * 1.5 * frac)
      ctx.stroke()
    }
    ctx.lineCap = 'butt'
    txt(ctx, String(Math.round(c.speed * 0.36)), cx, cy - 2, 26, '#e8eef7')
    txt(ctx, 'km/h', cx, cy + 20, 11, '#8b919c', 'center', 600)
  }

  // Drift readout.
  if (S.status === 'running' && S.pending > 0) {
    const col = MULT_COLORS[S.mult - 1]
    const val = Math.round(S.pending * S.mult)
    txt(ctx, `+${val.toLocaleString()}`, W / 2, 98, 34, col)
    let line = `${S.mult}x chain`
    if (S.drifting) line += `   ${Math.round(c.beta * 57.2958)} deg`
    txt(ctx, line, W / 2, 124, 14, '#e8eef7', 'center', 600)
    if (!S.drifting && S.bankT > 0) {
      ctx.fillStyle = 'rgba(20,26,34,0.85)'
      ctx.fillRect(W / 2 - 80, 140, 160, 5)
      ctx.fillStyle = col
      ctx.fillRect(W / 2 - 80, 140, 160 * (S.bankT / BANK_WINDOW), 5)
    }
  }

  if (S.status === 'running' && S.wrong > 0.6 && Math.floor(S.t * 3) % 2 === 0) {
    txt(ctx, 'Wrong way', W / 2, 176, 26, '#ef4444')
  }

  // Messages.
  for (let i = 0; i < S.msgs.length; i++) {
    const m = S.msgs[i]
    const a = Math.min(1, (m.life - m.age) / 0.4) * Math.min(1, m.age / 0.08)
    const pop = 1 + Math.max(0, 0.18 - m.age) * 2
    ctx.globalAlpha = clamp(a, 0, 1)
    txt(ctx, m.text, W / 2, H * 0.76 + (S.msgs.length - 1 - i) * 30, m.size * pop, m.color)
  }
  ctx.globalAlpha = 1

  // Countdown / go.
  if (S.status === 'countdown') {
    const n = Math.ceil(S.countdown - 0.4)
    const frac = S.countdown - 0.4 - Math.floor(S.countdown - 0.4)
    const size = 88 + (n >= 1 ? frac * 20 : 0)
    txt(ctx, n >= 1 ? String(n) : 'GO!', W / 2, H * 0.4, size, n >= 1 ? '#e8eef7' : '#39ff14')
  } else if (S.status === 'running' && S.goFlash > 0) {
    ctx.globalAlpha = clamp(S.goFlash / 0.5, 0, 1)
    txt(ctx, 'GO!', W / 2, H * 0.4, 96, '#39ff14')
    ctx.globalAlpha = 1
  }
}
// @engine-end

/* ------------------------------------------------------------- component */

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas',
  ArrowDown: 'brake', KeyS: 'brake',
  Space: 'hand', ShiftLeft: 'hand', ShiftRight: 'hand',
}

const CSS = `
.dh { width: 100%; max-width: 880px; display: flex; flex-direction: column; align-items: stretch; }
.dh .stats-row { flex-wrap: wrap; gap: 0.3rem 1.4rem; font-size: 0.95rem; }
.dh .dh-canvas { width: 100%; height: auto; aspect-ratio: 8 / 5; display: block; background: #07100d; border: 1px solid var(--line); border-radius: 6px; touch-action: none; }
.dh .canvas-wrap .overlay { border-radius: 6px; gap: 0.5rem; }
.dh .overlay h3 { font-size: 1.6rem; margin: 0; }
.dh .overlay .final { font: 700 2.4rem var(--display); color: var(--neon); margin: 0; }
.dh .overlay .kv { display: flex; gap: 1.2rem; flex-wrap: wrap; justify-content: center; color: var(--silver); font-size: 0.9rem; margin: 0; }
.dh .overlay .kv b { color: var(--text); font-family: var(--display); }
.dh .overlay .note { display: block; max-width: 48ch; color: var(--muted); font-size: 0.85rem; margin: 0; }
.dh-touch { display: none; grid-template-columns: 1fr 1fr 1fr 1fr 1.4fr; gap: 0.4rem; margin-top: 0.75rem; }
.dh-touch button { background: var(--surface-2); border: 1px solid var(--line); color: var(--silver); border-radius: 4px; padding: 0.9rem 0; font-size: 0.95rem; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none; }
.dh-touch button:active { border-color: var(--neon); color: var(--neon); }
.dh-touch button.go { border-color: var(--neon); color: var(--neon); }
@media (hover: none), (pointer: coarse) { .dh-touch { display: grid; } }
.stage:fullscreen .dh { max-width: min(100vw, 160vh); }
`

function TouchBtn({ keys, k, cls, label, aria }) {
  const on = (e) => {
    e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* not supported */ }
    keys.current[k] = true
  }
  const off = () => { keys.current[k] = false }
  return (
    <button
      type="button"
      className={cls}
      aria-label={aria}
      onPointerDown={on}
      onPointerUp={off}
      onPointerCancel={off}
      onLostPointerCapture={off}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  )
}

export default function DriftHunters({ api }) {
  const canvasRef = useRef(null)
  const keysRef = useRef({ left: false, right: false, gas: false, brake: false, hand: false })
  const actions = useRef({ start: () => {}, resume: () => {} })
  const [ui, setUi] = useState('ready') // ready | play | paused | over
  const [hud, setHud] = useState({ score: 0, combo: 0, mult: 1 })
  const [best, setBest] = useState(() => api.getBest())
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return undefined
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const pat = makeGroundPattern(ctx)
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const totals = { runs: 0, maxScore: 0, totalDriftPoints: 0, bestChain: 0, bestCp: 0, ...(api.loadSave() || {}) }

    const seed = () => (Math.random() * 2147483647) | 0
    let S = newSim(seed())
    S.reduce = reduce
    let shown = 'ready'
    const keys = keysRef.current
    const inp = { steer: 0, gas: 0, brake: false, hand: false }
    const pad = { steer: 0, gas: 0, brake: 0, hand: false }
    let padStart = false
    let raf = 0
    let last = performance.now()
    let acc = 0
    let hudT = 0

    const sync = () => {
      const u = S.status === 'countdown' || S.status === 'running' ? 'play' : S.status
      if (u !== shown) {
        shown = u
        setUi(u)
      }
    }
    const start = () => {
      S = newSim(seed())
      S.reduce = reduce
      S.status = 'countdown'
      acc = 0
      setSummary(null)
      setHud({ score: 0, combo: 0, mult: 1 })
      sync()
    }
    const pause = () => {
      if (S.status === 'running' || S.status === 'countdown') {
        S.pausedFrom = S.status
        S.status = 'paused'
        sync()
      }
    }
    const resume = () => {
      if (S.status === 'paused') {
        S.status = S.pausedFrom
        last = performance.now()
        sync()
      }
    }
    actions.current = { start, resume }

    const finish = () => {
      const final = Math.round(S.score)
      totals.runs += 1
      totals.maxScore = Math.max(totals.maxScore, final)
      totals.totalDriftPoints += final
      totals.bestChain = Math.max(totals.bestChain || 0, Math.round(S.bestChain))
      totals.bestCp = Math.max(totals.bestCp || 0, S.cp)
      api.saveGame({ ...totals })
      const isBest = final > 0 ? api.submitScore(final) : false
      setBest(api.getBest())
      setSummary({
        score: final,
        newBest: !!isBest,
        chain: Math.round(S.bestChain),
        cp: S.cp,
        km: ((S.car.idxF - START_IDX) * STEP * PX_TO_M) / 1000,
      })
    }

    const readInput = () => {
      inp.steer = clamp((keys.right ? 1 : 0) - (keys.left ? 1 : 0) + pad.steer, -1, 1)
      inp.gas = Math.max(keys.gas ? 1 : 0, pad.gas)
      inp.brake = keys.brake || pad.brake > 0.3
      inp.hand = keys.hand || pad.hand
      return inp
    }

    const pollPad = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : null
      let gp = null
      if (pads) for (let i = 0; i < pads.length; i++) if (pads[i]) { gp = pads[i]; break }
      if (!gp) {
        pad.steer = 0
        pad.gas = 0
        pad.brake = 0
        pad.hand = false
        padStart = false
        return
      }
      const ax = gp.axes[0] || 0
      pad.steer = Math.abs(ax) > 0.12 ? ax : 0
      pad.gas = gp.buttons[7] ? gp.buttons[7].value : 0
      pad.brake = gp.buttons[6] ? gp.buttons[6].value : 0
      pad.hand = !!((gp.buttons[0] && gp.buttons[0].pressed) || (gp.buttons[2] && gp.buttons[2].pressed))
      const st = !!(gp.buttons[9] && gp.buttons[9].pressed)
      if (st && !padStart) {
        if (S.status === 'ready' || S.status === 'over') start()
        else if (S.status === 'paused') resume()
        else pause()
      }
      padStart = st
    }

    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      pollPad()
      const input = readInput()
      if (S.status === 'countdown' || S.status === 'running') {
        acc += dt
        while (acc >= SIM_DT) {
          stepSim(S, input, SIM_DT)
          acc -= SIM_DT
          if (S.status === 'over') break
        }
      }
      if (S.status !== 'paused') advanceFx(S, input, dt)
      drawScene(ctx, S, pat, dpr, input)

      if (S.over && !S.handled) {
        S.handled = true
        finish()
      }
      sync()
      hudT += dt
      if (hudT > 0.1) {
        hudT = 0
        const next = { score: Math.round(S.score + S.pending * S.mult), combo: Math.round(S.pending), mult: S.mult }
        setHud((h) => (h.score === next.score && h.combo === next.combo && h.mult === next.mult ? h : next))
      }
    }
    raf = requestAnimationFrame(frame)

    const typing = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
    const onKeyDown = (e) => {
      if (typing(e.target)) return
      const a = KEYMAP[e.code]
      if (a) {
        e.preventDefault()
        keys[a] = true
        return
      }
      if (e.code === 'Enter') {
        e.preventDefault()
        if (e.repeat) return
        if (S.status === 'ready' || S.status === 'over') start()
        else if (S.status === 'paused') resume()
      } else if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
        if (S.status === 'paused') resume()
        else pause()
      } else if (e.code === 'KeyR' && !e.repeat) {
        recoverCar(S)
      }
    }
    const onKeyUp = (e) => {
      const a = KEYMAP[e.code]
      if (a) {
        if (e.code === 'Space') e.preventDefault()
        keys[a] = false
      }
    }
    const releaseAll = () => {
      keys.left = keys.right = keys.gas = keys.brake = keys.hand = false
      pause()
    }
    const onVis = () => { if (document.hidden) releaseAll() }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseAll)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseAll)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [api])

  const keys = keysRef

  return (
    <div className="dh">
      <style>{CSS}</style>
      <div className="stats-row">
        <span>Score <b>{hud.score.toLocaleString()}</b></span>
        <span>Drift Combo <b style={{ color: '#38bdf8' }}>{hud.combo.toLocaleString()}</b></span>
        <span>Multiplier <b style={{ color: '#f97316' }}>{hud.mult}x</b></span>
        <span>Best <b>{best.toLocaleString()}</b></span>
      </div>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} className="dh-canvas" width={W} height={H} aria-label="Drift Hunters game view" />
        {ui === 'ready' && (
          <div className="overlay">
            <h3>Drift Hunters</h3>
            <p className="note">
              Hold slides to build points, link them to push the multiplier to 10x, and straighten out to bank the
              chain. Checkpoints add time. A hard hit on the barrier wipes the chain you have not banked.
            </p>
            <button className="btn primary big" onClick={() => actions.current.start()}>Start Drifting</button>
            <p className="note">
              <kbd>A</kbd> <kbd>D</kbd> steer, <kbd>W</kbd> gas, <kbd>S</kbd> brake, <kbd>Space</kbd> handbrake,{' '}
              <kbd>R</kbd> reset, <kbd>P</kbd> pause. Gamepads work too.
            </p>
          </div>
        )}
        {ui === 'paused' && (
          <div className="overlay">
            <h3>Paused</h3>
            <button className="btn primary big" onClick={() => actions.current.resume()}>Resume</button>
            <p className="note">Press <kbd>P</kbd> or <kbd>Enter</kbd> to carry on.</p>
          </div>
        )}
        {ui === 'over' && (
          <div className="overlay">
            <h3>Time&apos;s up</h3>
            <p className="final">{summary ? summary.score.toLocaleString() : hud.score.toLocaleString()}</p>
            {summary && summary.newBest && <p className="hint ok">New high score!</p>}
            {summary && (
              <p className="kv">
                <span>Best chain <b>{summary.chain.toLocaleString()}</b></span>
                <span>Checkpoints <b>{summary.cp}</b></span>
                <span>Distance <b>{summary.km.toFixed(2)} km</b></span>
              </p>
            )}
            <button className="btn primary big" onClick={() => actions.current.start()}>Play again</button>
          </div>
        )}
      </div>
      <div className="dh-touch">
        <TouchBtn keys={keys} k="left" label="◀" aria="Steer left" />
        <TouchBtn keys={keys} k="right" label="▶" aria="Steer right" />
        <TouchBtn keys={keys} k="brake" label="Brake" aria="Brake" />
        <TouchBtn keys={keys} k="hand" label="Drift" aria="Handbrake" />
        <TouchBtn keys={keys} k="gas" cls="go" label="Gas" aria="Gas" />
      </div>
    </div>
  )
}
