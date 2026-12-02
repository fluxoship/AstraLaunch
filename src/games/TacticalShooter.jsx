:root {
  --bg: #07090d;
  --surface: #0e131b;
  --surface-2: #131a24;
  --line: #1c2533;
  --neon: #00d4ff;
  --blue: #2563eb;
  --red: #ff4d6d;
  --green: #2dd4bf;
  --ok: #2dd4bf;
  --silver: #c3d2e4;
  --grey: #8494ad;
  --text: #e6f1fa;
  --muted: #7a8aa3;
  --radius: 14px;
  --shadow: 0 18px 40px -18px rgba(0, 0, 0, 0.85), 0 1px 0 rgba(255, 255, 255, 0.04) inset;
  --display: 'Montserrat', 'Segoe UI', system-ui, sans-serif;
  --body: 'DM Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  color-scheme: dark;
}

*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  min-height: 100vh;
  background: radial-gradient(1100px 620px at 78% -8%, rgba(37, 99, 235, 0.16), transparent 70%), radial-gradient(900px 560px at 6% 8%, rgba(0, 212, 255, 0.07), transparent 70%), var(--bg);
  background-attachment: fixed;
  color: var(--text);
  font: 400 16px/1.55 var(--body);
}
h1, h2, h3 { font-family: var(--display); line-height: 1.15; margin: 0 0 0.5rem; letter-spacing: -0.01em; font-weight: 700; }
h1 { font-size: clamp(1.9rem, 4.5vw, 3rem); }
h2 { font-size: 1.25rem; }
h3 { font-size: 1.05rem; }
p { margin: 0 0 0.75rem; }
a { color: var(--neon); text-decoration: none; }
a:hover { text-decoration: underline; }
code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.85em; background: var(--surface-2); padding: 0.1em 0.35em; border-radius: 4px; word-break: break-word; }
kbd { font: 600 0.8em var(--display); background: var(--surface-2); border: 1px solid var(--line); border-radius: 5px; padding: 0.1em 0.45em; }
:focus-visible { outline: 2px solid var(--neon); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }

/* Layout */
.app { display: grid; grid-template-columns: auto minmax(0, 1fr); min-height: 100vh; }
.app-main { min-width: 0; display: flex; flex-direction: column; min-height: 100vh; }
.page { width: 100%; max-width: 1240px; margin: 0 auto; padding: 1.25rem 1.5rem 3rem; flex: 1; outline: none; }
.skip { position: absolute; left: -9999px; top: 0.5rem; z-index: 100; background: var(--neon); color: #03121a; border: 0; border-radius: 4px; padding: 0.5rem 0.9rem; font: 700 0.9rem var(--body); cursor: pointer; }
.skip:focus { left: 0.5rem; }
.topbar {
  position: sticky; top: 0; z-index: 20;
  display: flex; align-items: center; gap: 1rem;
  min-height: 56px; padding: 0.6rem 1.5rem;
  background: rgba(7, 9, 13, 0.55); backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--line);
}
.brand-mobile { display: none; text-decoration: none !important; }
.status-chip { display: inline-flex; align-items: center; gap: 0.5rem; font: 600 0.72rem var(--display); letter-spacing: 0.08em; text-transform: uppercase; color: var(--silver); border: 1px solid var(--line); background: var(--surface); border-radius: 3px; padding: 0.3rem 0.65rem; }
.status-chip i { width: 7px; height: 7px; border-radius: 50%; background: var(--grey); }
.status-chip.on { color: var(--neon); border-color: rgba(0, 212, 255, 0.4); }
.status-chip.on i { background: var(--neon); box-shadow: 0 0 8px var(--neon); }
.status-chip.guest i { background: #f5b72b; }
.acct { margin-left: auto; display: flex; gap: 0.5rem; align-items: center; }
.footer { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding: 1.5rem 1.5rem; color: var(--muted); font-size: 0.85rem; border-top: 1px solid var(--line); width: 100%; max-width: 1240px; margin: 0 auto; }
.page-title { font-size: clamp(1.6rem, 3.5vw, 2.2rem); }
.pill { display: inline-block; font: 500 0.78rem var(--body); color: var(--muted); border: 1px solid var(--line); border-radius: 3px; padding: 0.1rem 0.5rem; }
.lib-head { display: flex; align-items: center; gap: 0.8rem; flex-wrap: wrap; margin-bottom: 0.9rem; }
.lib-head .page-title { margin: 0; }

/* Sidebar */
.sidebar {
  position: sticky; top: 0; z-index: 30; height: 100vh; width: 72px; flex-shrink: 0;
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--surface); border-right: 1px solid var(--line);
  padding: 0.75rem 0.6rem; transition: width 0.2s ease;
}
.sidebar[data-open='true'] { width: 236px; }
.side-nav { flex: 1; display: flex; flex-direction: column; gap: 0.2rem; margin-top: 0.4rem; }
.side-bottom { display: flex; flex-direction: column; gap: 0.2rem; padding-top: 0.5rem; border-top: 1px solid var(--line); }
.side-div { height: 1px; background: var(--line); margin: 0.5rem 0.4rem; flex: none; }
.side-item, .side-brand {
  position: relative; display: flex; align-items: center; gap: 0.85rem; flex: none;
  width: 100%; height: 44px; padding: 0 0 0 16px; border: 0; border-radius: 4px;
  background: none; color: var(--grey); font: 500 0.95rem var(--body);
  text-decoration: none !important; cursor: pointer; text-align: left; white-space: nowrap;
}
.side-brand { color: var(--text); margin-bottom: 0.2rem; }
.side-item:hover, .side-brand:hover { background: var(--surface-2); color: var(--text); }
.side-item.active { color: var(--neon); background: rgba(0, 212, 255, 0.08); box-shadow: inset 2px 0 0 var(--neon); }
.side-ico { width: 28px; height: 28px; flex: none; display: grid; place-items: center; }
.side-ico svg { width: 24px; height: 24px; }
.side-brand .side-ico svg { width: 28px; height: 28px; }
.side-label { overflow: hidden; opacity: 0; transition: opacity 0.15s ease; pointer-events: none; display: flex; flex-direction: column; line-height: 1.2; }
.sidebar[data-open='true'] .side-label { opacity: 1; transition-delay: 0.08s; }
.side-user b { color: var(--text); font-weight: 600; max-width: 140px; overflow: hidden; text-overflow: ellipsis; }
.side-user small { color: var(--muted); font-size: 0.72rem; }
.avatar { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--bg); border: 1.5px solid var(--line); color: var(--silver); font: 700 0.8rem var(--display); }
.avatar.on { border-color: var(--neon); color: var(--neon); }
.side-item.active .avatar { border-color: var(--neon); }
.side-badge { position: absolute; top: 5px; left: 34px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--neon); color: #03121a; font: 800 0.68rem/16px var(--display); text-align: center; }

/* Controls */
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem;
  font: 600 0.95rem var(--body); color: var(--text); text-decoration: none;
  background: var(--surface-2); border: 1px solid var(--line); border-radius: 4px;
  padding: 0.55rem 1rem; cursor: pointer; transition: border-color 0.15s, background 0.15s;
}
.btn:hover { border-color: var(--neon); text-decoration: none; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; border-color: var(--line); }
.btn.primary { background: var(--neon); border-color: var(--neon); color: #03121a; }
.btn.primary:hover { background: #5fe6ff; }
.btn.ghost { background: transparent; }
.btn.small { padding: 0.3rem 0.65rem; font-size: 0.85rem; }
.btn.big { padding: 0.8rem 1.4rem; font-size: 1.02rem; }
.link, .link-row { background: none; border: 0; color: var(--neon); cursor: pointer; font: inherit; padding: 0; text-align: left; }
.link:hover, .link-row:hover { text-decoration: underline; }
.link-row { color: var(--text); flex: 1; padding: 0.3rem 0; }
input[type='text'], input[type='email'], input[type='password'], input[type='search'], input:not([type]), input[type='range'] { font: inherit; }
input:not([type='range']):not([type='checkbox']) {
  width: 100%; color: var(--text); background: var(--bg);
  border: 1px solid var(--line); border-radius: 4px; padding: 0.6rem 0.75rem;
}
input:not([type='checkbox']):focus { outline: none; border-color: var(--neon); box-shadow: 0 0 0 3px rgba(0, 212, 255, 0.15); }
textarea { font: inherit; width: 100%; resize: vertical; min-height: 7rem; color: var(--text); background: var(--bg); border: 1px solid var(--line); border-radius: 4px; padding: 0.6rem 0.75rem; }
textarea:focus { outline: none; border-color: var(--neon); box-shadow: 0 0 0 3px rgba(0, 212, 255, 0.15); }
select { font: inherit; color: var(--text); background: var(--surface-2); border: 1px solid var(--line); border-radius: 4px; padding: 0.5rem 0.65rem; }
select:focus { outline: none; border-color: var(--neon); box-shadow: 0 0 0 3px rgba(0, 212, 255, 0.15); }
.field { display: flex; flex-direction: column; gap: 0.3rem; font-weight: 500; font-size: 0.92rem; }
.hint { color: var(--muted); font-size: 0.85rem; margin: 0; font-weight: 400; }
.hint.ok { color: var(--ok); }
.hint.bad { color: var(--red); }
.row { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: center; }
.row.nowrap { flex-wrap: nowrap; }
.row.between { justify-content: space-between; }
.stack { display: flex; flex-direction: column; gap: 0.8rem; border: 0; padding: 0; margin: 0; min-width: 0; }
fieldset:disabled { opacity: 0.6; }
.chip { display: inline-flex; flex-direction: column; background: var(--surface-2); border: 1px solid var(--line); color: var(--silver); border-radius: 999px; padding: 0.2rem 0.75rem; font: 500 0.85rem var(--body); cursor: default; }
button.chip { cursor: pointer; }
button.chip:hover { border-color: var(--neon); }
.chip.on { background: rgba(0, 212, 255, 0.12); border-color: var(--neon); color: var(--neon); }
.chip.user { border-radius: 6px; text-decoration: none; padding: 0.25rem 0.8rem; line-height: 1.25; }
.chip.user b { color: var(--text); }
.chip.user span { color: var(--muted); font-size: 0.75rem; }
ul.chips { list-style: none; display: flex; gap: 0.4rem; flex-wrap: wrap; padding: 0; margin: 0.75rem 0; }
div.chips { display: flex; gap: 0.4rem; flex-wrap: wrap; margin: 0.75rem 0 1.25rem; }
.divider { display: flex; align-items: center; gap: 0.8rem; color: var(--muted); font-size: 0.85rem; }
.divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--line); }
.tabs { display: flex; gap: 0.3rem; flex-wrap: wrap; margin-bottom: 1rem; }
.tabs button { background: var(--surface); border: 1px solid var(--line); color: var(--silver); border-radius: 4px; padding: 0.45rem 0.9rem; cursor: pointer; font: 500 0.9rem var(--body); }
.tabs button.active { border-color: var(--neon); color: var(--neon); background: rgba(0, 212, 255, 0.08); }
.seg { display: inline-flex; border: 1px solid var(--line); border-radius: 4px; overflow: hidden; }
.seg button { background: var(--surface); border: 0; color: var(--silver); padding: 0.55rem 0.9rem; cursor: pointer; font: 500 0.9rem var(--body); }
.seg button.active { background: rgba(0, 212, 255, 0.14); color: var(--neon); }

/* Panels & banners */
.panel { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 1.1rem 1.25rem; margin-bottom: 1rem; }
.panel.empty, .empty { text-align: center; padding: 2rem 1rem; }
.panel.empty { display: flex; flex-direction: column; align-items: center; gap: 0.4rem; }
.loading { color: var(--muted); padding: 1.5rem; text-align: center; }
.banner { display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; padding: 0.6rem 1.25rem; font-size: 0.9rem; border-bottom: 1px solid var(--line); }
.banner.warn { background: #2a2108; color: #ffe08a; border-color: #5c4a10; }
.banner.err { background: #2b0c14; color: #ffb3c0; border-color: #5e1827; }
.banner.info { background: #0f2a12; color: #b6ffa6; }

/* Details */
.details { display: flex; flex-direction: column; gap: 1rem; }
.details-head { display: flex; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap; align-items: flex-start; }
.details-head h1 { margin: 0.4rem 0 0.4rem; }
.lede { color: var(--silver); max-width: 62ch; }
.details-cta { display: flex; flex-direction: column; gap: 0.5rem; min-width: 200px; }
.details-grid { display: grid; grid-template-columns: 1.4fr 1fr; gap: 1rem; }
.details-grid .panel { margin: 0; }
.stat-grid.one { grid-template-columns: 1fr; margin: 0; }
.small-b { font-size: 1rem !important; }
.btn.launch { background: #00d4ff; border-color: #00d4ff; color: #03121a; font: 800 1.1rem var(--display); letter-spacing: 0.04em; padding: 0.9rem 1.6rem; box-shadow: 0 3px 0 #0a6f8c, 0 0 24px rgba(0, 212, 255, 0.3); }
.btn.launch:hover { background: #5fe6ff; border-color: #5fe6ff; text-decoration: none; box-shadow: 0 3px 0 #0a6f8c, 0 0 34px rgba(0, 212, 255, 0.5); }
.btn.launch:active { transform: translateY(2px); box-shadow: 0 1px 0 #0a6f8c; }
.btn.danger { background: transparent; border-color: var(--red); color: var(--red); }
.btn.danger:hover { background: rgba(239, 68, 68, 0.12); }

/* MC versions */
.versions { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 0.6rem; }
.ver { display: flex; flex-direction: column; gap: 0.2rem; text-align: left; background: var(--bg); color: var(--text); border: 1px solid var(--line); border-radius: 4px; padding: 0.65rem 0.8rem; cursor: pointer; font: inherit; }
.ver:hover { border-color: var(--grey); }
.ver.on { border-color: var(--neon); box-shadow: inset 3px 0 0 var(--neon); background: rgba(0, 212, 255, 0.06); }
.ver-name { font: 700 0.98rem var(--display); }
.ver-tag { font-size: 0.72rem; color: var(--green); }
.ver-blurb { font-size: 0.8rem; color: var(--muted); }
.mc-launch-row { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; margin-top: 1rem; }
.mc-launch-row .btn.launch { display: inline-block; }
.lan-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.25rem; margin: 0.9rem 0; }
.lan-grid h3 { margin: 0 0 0.4rem; font: 700 1rem var(--display); color: var(--green); }
.steps { margin: 0; padding-left: 1.2rem; color: var(--silver); display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.9rem; }
.notes { margin: 0; padding-left: 1.1rem; color: var(--muted); font-size: 0.82rem; display: flex; flex-direction: column; gap: 0.3rem; }

/* Game shell */
.shell { --accent: var(--neon); }
.shell-bar { display: flex; align-items: center; gap: 0.9rem; flex-wrap: wrap; margin-bottom: 0.9rem; }
.shell-bar h1 { font-size: 1.5rem; margin: 0; color: var(--accent); }
.shell-stats { display: flex; gap: 1rem; flex: 1; flex-wrap: wrap; color: var(--muted); font-size: 0.85rem; }
.shell-stats b { color: var(--text); }
.stage { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 1rem; display: flex; justify-content: center; margin-bottom: 0.75rem; }
.stage:fullscreen { background: var(--bg); align-items: center; }
.stats-row { display: flex; justify-content: center; gap: 1.5rem; margin-bottom: 0.75rem; color: var(--muted); }
.stats-row b { color: var(--text); font-family: var(--display); }
.canvas-wrap, .fps { position: relative; }
.overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.6rem; text-align: center; padding: 1rem; background: rgba(10, 12, 15, 0.82); border-radius: 4px; }
.snake, .reflex { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: stretch; }
.snake canvas { width: 100%; height: auto; aspect-ratio: 1; border: 1px solid var(--line); border-radius: 4px; display: block; touch-action: none; }
.dpad { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.4rem; margin-top: 0.75rem; }
.dpad button { background: var(--surface-2); border: 1px solid var(--line); color: var(--silver); border-radius: 4px; padding: 0.7rem 0; font-size: 1rem; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .dpad { display: none; } }

.reflex-pad { min-height: 260px; border-radius: 6px; border: 1px solid var(--line); background: var(--surface-2); color: var(--text); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.4rem; cursor: pointer; padding: 1rem; font: inherit; }
.reflex-pad strong { font: 700 1.9rem var(--display); }
.reflex-pad span { color: var(--silver); font-size: 0.9rem; }
.reflex-pad.wait, .reflex-pad.early { background: #3a1010; border-color: var(--red); }
.reflex-pad.go { background: #0b3a12; border-color: var(--green); }

/* FPS base */
.fps { width: 100%; max-width: 960px; }
.fps-view { width: 100%; aspect-ratio: 16 / 9; max-height: 72vh; background: #000; border-radius: 4px; overflow: hidden; }
.fps-view canvas { width: 100%; height: 100%; display: block; }
.stage:fullscreen .fps-view { max-height: 100vh; }
.fps-hud { position: absolute; inset: 0; pointer-events: none; font-family: var(--display); }
.fps-top { display: flex; justify-content: center; gap: 1.5rem; padding: 0.6rem; text-shadow: 0 0 6px #000; }
.fps-top b { color: var(--neon); }
.fps-banner { position: absolute; top: 22%; width: 100%; text-align: center; font-size: clamp(1.5rem, 4vw, 2.6rem); color: var(--neon); text-shadow: 0 0 18px rgba(0, 212, 255, 0.6); }

/* Crosshair — true center, dot + 4 ticks, dynamic gap */
.crosshair {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 3;
}
.crosshair .dot {
  position: absolute;
  top: calc(var(--dot, 2px) / -2);
  left: calc(var(--dot, 2px) / -2);
  width: var(--dot, 2px);
  height: var(--dot, 2px);
  border-radius: 50%;
  background: #e6f1fa;
  box-shadow: 0 0 4px #000, 0 0 1px #000;
}
.crosshair i { position: absolute; background: #e6f1fa; box-shadow: 0 0 3px #000; }
.crosshair i.t { width: 2px; height: 7px; left: -1px; top: calc(-1 * (var(--gap, 7px) + 7px)); }
.crosshair i.b { width: 2px; height: 7px; left: -1px; top: var(--gap, 7px); }
.crosshair i.l { width: 7px; height: 2px; top: -1px; left: calc(-1 * (var(--gap, 7px) + 7px)); }
.crosshair i.r { width: 7px; height: 2px; top: -1px; left: var(--gap, 7px); }
.crosshair.aiming i { background: var(--neon); box-shadow: 0 0 4px rgba(0, 212, 255, 0.6); }
.crosshair.aiming .dot { background: var(--neon); box-shadow: 0 0 6px var(--neon); }

/* Vitals */
.fps-bottom { position: absolute; left: 0; right: 0; bottom: 0; display: flex; justify-content: space-between; align-items: flex-end; padding: 0.9rem 1rem; gap: 1rem; }
.vitals { display: flex; flex-direction: column; gap: 0.35rem; width: min(280px, 55%); }
.hp-wrap { position: relative; display: flex; flex-direction: column; gap: 0.28rem; padding: 0.5rem 0.65rem; background: rgba(10, 12, 15, 0.66); border: 1px solid var(--line); border-radius: 10px; backdrop-filter: blur(6px); transition: border-color 0.2s ease; }
.hp-wrap.low { border-color: rgba(255, 77, 109, 0.6); box-shadow: 0 0 20px -6px rgba(255, 77, 109, 0.55); animation: low-hp 0.9s ease-in-out infinite alternate; }
.hp-wrap.hit { border-color: #ff4d6d; box-shadow: 0 0 24px -4px rgba(255, 77, 109, 0.85); }
@keyframes low-hp { from { box-shadow: 0 0 12px -8px rgba(255, 77, 109, 0.4); } to { box-shadow: 0 0 22px -4px rgba(255, 77, 109, 0.75); } }
.hp-label { display: flex; justify-content: space-between; align-items: baseline; font: 600 0.7rem var(--display); letter-spacing: 0.08em; text-transform: uppercase; color: var(--silver); }
.hp-label b { font: 800 1.15rem var(--display); color: var(--text); text-shadow: 0 0 6px #000; }
.hp-wrap.low .hp-label b { color: #ffb3c0; }
.hp-track {
  position: relative;
  height: 10px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.55);
  overflow: hidden;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.04);
}
.hp-fill {
  position: absolute;
  inset: 0;
  transform-origin: left center;
  transform: scaleX(1);
  background: linear-gradient(90deg, #ff4d6d 0%, #ff8f4d 35%, #ffd166 60%, #2dd4bf 100%);
  transition: transform 0.18s ease-out;
  border-radius: inherit;
}
.hp-glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.15), transparent 60%);
  mix-blend-mode: overlay;
  opacity: 0.6;
}
.st-track {
  position: relative;
  height: 4px;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.45);
  overflow: hidden;
}
.st-fill {
  position: absolute;
  inset: 0;
  transform-origin: left center;
  transform: scaleX(1);
  background: linear-gradient(90deg, #00d4ff, #2563eb);
  transition: transform 0.18s ease-out;
}

.ammo { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.1; font-size: 1.5rem; font-weight: 700; text-shadow: 0 0 6px #000; }
.ammo small { font: 600 0.66rem var(--display); letter-spacing: 0.06em; text-transform: uppercase; color: var(--silver); opacity: 0.85; }
.ammo span { display: inline-flex; align-items: baseline; gap: 0.2rem; }
.ammo span em { font: 600 0.9rem var(--display); color: var(--silver); font-style: normal; }
.ammo .state { font: 700 0.7rem var(--display); letter-spacing: 0.06em; color: var(--neon); padding: 0.05rem 0.4rem; border: 1px solid rgba(0, 212, 255, 0.4); border-radius: 4px; }
.ammo.low span { color: var(--red); text-shadow: 0 0 10px rgba(255, 77, 109, 0.6), 0 0 6px #000; animation: low-ammo 0.9s ease-in-out infinite alternate; }
@keyframes low-ammo { from { opacity: 0.75; } to { opacity: 1; } }

.fps-hurt { position: absolute; inset: 0; pointer-events: none; opacity: 0; box-shadow: inset 0 0 120px 30px rgba(255, 45, 85, 0.75); border-radius: 4px; }
.fps-hit { position: absolute; top: 50%; left: 50%; width: 22px; height: 22px; margin: -11px 0 0 -11px; pointer-events: none; opacity: 0; z-index: 6; }
.fps-hit::before, .fps-hit::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(45deg, transparent 45%, #fff 45%, #fff 55%, transparent 55%),
    linear-gradient(-45deg, transparent 45%, #fff 45%, #fff 55%, transparent 55%);
  filter: drop-shadow(0 0 3px rgba(0, 0, 0, 0.8));
}
.fps-hit[data-head='1']::before, .fps-hit[data-head='1']::after { background: linear-gradient(45deg, transparent 45%, var(--red) 45%, var(--red) 55%, transparent 55%), linear-gradient(-45deg, transparent 45%, var(--red) 45%, var(--red) 55%, transparent 55%); }
.fps-hit[data-kill='1']::before, .fps-hit[data-kill='1']::after { background: linear-gradient(45deg, transparent 45%, #ffd166 45%, #ffd166 55%, transparent 55%), linear-gradient(-45deg, transparent 45%, #ffd166 45%, #ffd166 55%, transparent 55%); }

.fps-menu { background: rgba(10, 12, 15, 0.88); overflow-y: auto; }
.keys { list-style: none; padding: 0; margin: 0.25rem 0; color: var(--silver); font-size: 0.88rem; display: grid; gap: 0.2rem; }
.slider { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.85rem; color: var(--silver); width: min(260px, 100%); }
.slider input { accent-color: var(--neon); }

/* Tables, stats */
.table { width: 100%; border-collapse: collapse; }
.table th, .table td { text-align: left; padding: 0.55rem 0.6rem; border-bottom: 1px solid var(--line); }
.table th { color: var(--muted); font-weight: 500; font-size: 0.85rem; }
.table tr.me td { background: rgba(0, 212, 255, 0.07); color: var(--neon); }
.stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
.stat-grid div { background: var(--bg); border: 1px solid var(--line); border-radius: 4px; padding: 0.7rem 0.9rem; display: flex; flex-direction: column; }
.stat-grid small { color: var(--muted); }
.stat-grid b { font: 700 1.3rem var(--display); }

/* Friends & chat */
.split { display: grid; grid-template-columns: minmax(250px, 340px) 1fr; gap: 1rem; align-items: start; }
.side { display: flex; flex-direction: column; gap: 1rem; margin: 0; }
.list { list-style: none; margin: 0; padding: 0; }
.list li { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: 0.3rem 0.5rem; border-radius: 4px; }
.list li.sel { background: rgba(0, 212, 255, 0.1); }
.chat { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); display: flex; flex-direction: column; min-height: 420px; }
.chat-head { padding: 0.8rem 1rem; border-bottom: 1px solid var(--line); }
.chat-head h2 { margin: 0; }
.chat-log { flex: 1; overflow-y: auto; padding: 1rem; max-height: 55vh; display: flex; flex-direction: column; gap: 0.6rem; }
.msg { max-width: 80%; background: var(--surface-2); border-radius: 6px; padding: 0.4rem 0.7rem; align-self: flex-start; }
.msg.mine { align-self: flex-end; background: rgba(0, 212, 255, 0.12); }
.msg p { margin: 0; word-break: break-word; }
.who { font-size: 0.75rem; color: var(--muted); }
.who time { margin-left: 0.4rem; }
.chat-form { display: flex; gap: 0.5rem; padding: 0.75rem; border-top: 1px solid var(--line); }

.modal {
  position: relative; z-index: 1;
  width: min(440px, 100%); background: #141414; border: 1px solid #222222;
  border-radius: 8px; padding: 1.4rem;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.7), 0 0 44px rgba(0, 212, 255, 0.08);
}
.modal::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: 2px; background: linear-gradient(90deg, #00d4ff, rgba(0, 212, 255, 0)); border-radius: 8px 8px 0 0; }
.modal-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 0.75rem; padding-bottom: 0.65rem; border-bottom: 1px solid #222222; }
.modal-head h2 { margin: 0; }
.modal .field { color: #e8eef7; }
.modal .hint { color: #8b919c; }
.modal .hint.ok { color: var(--ok); }
.modal .hint.bad { color: #ff5c6c; }
.modal .divider { color: #8b919c; }
.modal .divider::before, .modal .divider::after { background: #222222; }
.modal input:not([type='range']):not([type='checkbox']) { background: #333333; border-color: #3d3d3d; }
.modal input:not([type='range']):not([type='checkbox']):focus { border-color: #00d4ff; box-shadow: 0 0 0 3px rgba(0, 212, 255, 0.18); }
.modal .btn { background: #222222; border-color: #333333; }
.modal .btn:hover { border-color: #00d4ff; }
.modal .btn.ghost { background: transparent; }
.modal .btn.primary { background: #00d4ff; border-color: #00d4ff; color: #03121a; }
.modal .btn.primary:hover { background: #5fe6ff; border-color: #5fe6ff; }
.modal .btn.primary:disabled { opacity: 0.5; }
.modal-foot { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin: 1rem 0 0; padding-top: 0.9rem; border-top: 1px solid #222222; font-size: 0.9rem; }

@media (max-width: 760px) {
  .details-grid { grid-template-columns: 1fr; }
  .details-cta { flex-direction: row; flex-wrap: wrap; width: 100%; }
  .banner-art { height: 150px; }
  .split { grid-template-columns: 1fr; }
  .shell-bar h1 { font-size: 1.25rem; }
  .fps-top { gap: 0.8rem; font-size: 0.85rem; }
  .library { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
  .lib-bar .search { flex-basis: 100%; }
}

/* Leaderboard */
.tabs-refresh { margin-left: auto; align-self: center; }
.table td.rank { width: 3.5rem; font-family: var(--display); color: var(--muted); }
.table td.rank.top { font-weight: 700; }
.table td.rank.r1 { color: var(--neon); }
.table td.rank.r2 { color: var(--silver); }
.table td.rank.r3 { color: #d9a066; }

/* Friends extras */
.lookup-card { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; background: var(--bg); border: 1px solid var(--line); border-left: 3px solid var(--neon); border-radius: 4px; padding: 0.6rem 0.75rem; }
.lookup-card > div { display: flex; flex-direction: column; min-width: 0; }
.chat-head { display: flex; flex-direction: column; gap: 0.5rem; }
.invite-actions { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
.invite-row { flex-wrap: wrap; }
.invite-row > span:first-child { min-width: 0; word-break: break-word; }
.st { font-style: normal; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
.st.accepted { color: var(--neon); }
.st.declined, .st.expired { color: var(--red); }

/* Invite toasts */
.toasts { position: fixed; right: 1rem; bottom: 1rem; z-index: 60; display: flex; flex-direction: column; gap: 0.6rem; width: min(360px, calc(100vw - 2rem)); }
.toast { background: var(--surface); border: 1px solid var(--line); border-left: 3px solid var(--neon); border-radius: 6px; padding: 0.75rem 0.9rem; box-shadow: 0 14px 40px rgba(0, 0, 0, 0.6); }
.toast p { margin: 0 0 0.35rem; }
.toast .row { margin-top: 0.5rem; }

/* Settings */
.form-narrow { max-width: 640px; }
.setting-row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; padding: 0.75rem 0; border-bottom: 1px solid var(--line); }
.setting-row:last-child { border-bottom: 0; padding-bottom: 0; }
.setting-text { display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; flex: 1 1 260px; }
.switch { position: relative; display: inline-block; width: 44px; height: 24px; flex: none; cursor: pointer; }
.switch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; }
.switch-track { position: absolute; inset: 0; background: var(--surface-2); border: 1px solid var(--line); border-radius: 3px; transition: background 0.15s, border-color 0.15s; }
.switch-track::after { content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; background: var(--grey); border-radius: 2px; transition: transform 0.15s, background 0.15s; }
.switch input:checked + .switch-track { background: rgba(0, 212, 255, 0.14); border-color: var(--neon); }
.switch input:checked + .switch-track::after { transform: translateX(20px); background: var(--neon); }
.switch input:focus-visible + .switch-track { outline: 2px solid var(--neon); outline-offset: 2px; }

html[data-glow='off'] .cover:hover, html[data-glow='off'] .cover:focus-within,
html[data-glow='off'] .cover:hover .cover-launch, html[data-glow='off'] .cover:focus-within .cover-launch,
html[data-glow='off'] .btn.launch, html[data-glow='off'] .btn.launch:hover,
html[data-glow='off'] .status-chip.on i, html[data-glow='off'] .toast { box-shadow: none; }

@media (max-width: 760px) {
  .app { grid-template-columns: minmax(0, 1fr); }
  .sidebar, .sidebar[data-open='true'] {
    position: fixed; inset: auto 0 0 0; top: auto; width: 100%; height: auto;
    flex-direction: row; align-items: stretch; justify-content: space-around;
    padding: 0.25rem 0.4rem calc(0.25rem + env(safe-area-inset-bottom));
    border-right: 0; border-top: 1px solid var(--line); overflow: visible; transition: none;
  }
  .side-brand, .side-div, .side-label { display: none; }
  .side-nav, .side-bottom { display: contents; }
  .side-item { flex: 1; justify-content: center; padding: 0; height: 48px; }
  .side-item.active { box-shadow: inset 0 2px 0 var(--neon); }
  .side-badge { left: calc(50% + 6px); }
  .brand-mobile { display: inline-block; }
  .topbar { padding: 0.5rem 1rem; gap: 0.6rem; }
  .status-chip { display: none; }
  .page { padding: 1rem 1rem 6rem; }
  .footer { padding-bottom: 5.5rem; }
  .toasts { bottom: 4.6rem; }
  .tabs-refresh { margin-left: 0; }
}

/* =====================================================================
   AstraLaunch v2
   ===================================================================== */
.space { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
.space-stars { width: 100%; height: 100%; display: block; }
.app { position: relative; z-index: 1; }

.logo { display: inline-flex; align-items: center; gap: 0.28em; font-family: var(--display); font-weight: 800; letter-spacing: -0.015em; line-height: 1; white-space: nowrap; }
.logo-ship { flex: none; margin-right: 0.12em; filter: drop-shadow(0 0 8px rgba(0, 212, 255, 0.45)); }
.astra { position: relative; display: inline-block; padding: 0.04em 0; }
.astra-text {
  display: inline-block;
  background: linear-gradient(100deg, #0a2a5c 0%, #1558d6 16%, #00d4ff 33%, #f0fdff 42%, #00d4ff 51%, #2563eb 68%, #0a2a5c 84%, #0a2a5c 100%) 0 0 / 300% 100% repeat-x;
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 0 7px rgba(0, 212, 255, 0.28));
  animation: liquid 9s linear infinite;
}
@keyframes liquid { from { background-position-x: 0; } to { background-position-x: 150%; } }
.astra-dot {
  position: absolute; left: var(--x); top: var(--y); width: 0.11em; height: 0.11em; border-radius: 50%;
  background: #f0fdff; box-shadow: 0 0 0.3em #7fe3ff; opacity: 0; pointer-events: none;
  animation: blink 4.4s ease-in-out infinite; animation-delay: var(--d);
}
@keyframes blink { 0%, 100% { opacity: 0; transform: scale(0.3); } 10% { opacity: 1; transform: scale(1); } 26% { opacity: 0; transform: scale(0.3); } }
.logo .launch {
  color: #000; font-weight: 800; padding: 0.07em 0.34em 0.09em; border-radius: 0.3em;
  background: linear-gradient(180deg, #f6fdff, #bde8ff);
  box-shadow: 0 0 0 1px rgba(0, 212, 255, 0.85), 0 0 16px rgba(0, 212, 255, 0.22);
}

.app { gap: 0; }
.page { padding-top: 1.5rem; }
.topbar { border-bottom-color: transparent; }
.footer { border-top-color: rgba(28, 37, 51, 0.7); }
.status-chip { border-radius: 999px; text-transform: none; letter-spacing: 0.01em; font: 500 0.8rem var(--body); background: rgba(14, 19, 27, 0.7); }
.status-chip.on { color: var(--neon); border-color: rgba(0, 212, 255, 0.35); }
.pill { border-radius: 999px; padding: 0.15rem 0.7rem; background: rgba(14, 19, 27, 0.6); }
.pill.cyan { color: var(--neon); border-color: rgba(0, 212, 255, 0.4); background: rgba(0, 212, 255, 0.08); font-weight: 600; }
.page-title { letter-spacing: -0.02em; }

.sidebar {
  top: 12px; height: calc(100vh - 24px); margin: 12px 0 12px 12px; border-radius: 22px;
  border: 1px solid var(--line); background: rgba(14, 19, 27, 0.72); backdrop-filter: blur(16px);
  box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.9), 0 1px 0 rgba(255, 255, 255, 0.04) inset;
}
.side-item, .side-brand { border-radius: 12px; }
.side-item:hover, .side-brand:hover { background: rgba(255, 255, 255, 0.04); }
.side-item.active { color: var(--neon); background: rgba(0, 212, 255, 0.1); box-shadow: inset 0 0 0 1px rgba(0, 212, 255, 0.22); }
.side-bottom { border-top-color: var(--line); }
.side-label { flex: 1; min-width: 0; }
.side-pill { margin-left: auto; margin-right: 12px; flex: none; font: 600 0.7rem var(--body); color: var(--neon); border: 1px solid rgba(0, 212, 255, 0.35); background: rgba(0, 212, 255, 0.08); border-radius: 999px; padding: 0.05rem 0.5rem; opacity: 0; transition: opacity 0.15s ease; }
.sidebar[data-open='true'] .side-pill { opacity: 1; transition-delay: 0.08s; }
.side-badge { background: var(--neon); color: #03121a; }
.avatar { background: var(--bg); }

.btn { border-radius: 12px; }
.btn.primary { box-shadow: 0 8px 22px -10px rgba(0, 212, 255, 0.7); }
.btn .ico, .cover-launch .ico { display: inline-grid; place-items: center; width: 1.15em; height: 1.15em; }
.btn .ico svg, .cover-launch .ico svg { width: 100%; height: 100%; }
input:not([type='range']):not([type='checkbox']), textarea, select { border-radius: 12px; }
.panel { border-radius: var(--radius); background: rgba(14, 19, 27, 0.78); }
.panel.float, .release { box-shadow: var(--shadow); }
.lib-bar { border-radius: 16px; background: rgba(14, 19, 27, 0.7); }
.seg, .tabs button { border-radius: 10px; }
.seg button.active { color: var(--neon); }
.chat { border-radius: var(--radius); }
.badge { border-radius: 999px; padding: 0.1rem 0.6rem; }
.badge.pvp { color: var(--red); background: rgba(255, 77, 109, 0.1); border-color: rgba(255, 77, 109, 0.45); }
.table tr.me td { color: var(--neon); }
.banner.info { background: rgba(0, 212, 255, 0.07); color: #9fe9ff; border-color: rgba(0, 212, 255, 0.2); }
.hp span { background: linear-gradient(90deg, var(--red), var(--neon)); }

.library { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 1.25rem; }
html[data-cards='s'] .library { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
html[data-cards='l'] .library { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); }
.cover {
  position: relative; display: block; overflow: hidden; color: var(--text);
  background: linear-gradient(180deg, #121925, #0c1118);
  border: 1px solid var(--line); border-radius: 18px; box-shadow: var(--shadow);
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}
.cover-link { display: block; color: inherit; text-decoration: none !important; border-radius: inherit; }
.cover-link:focus-visible { outline: 2px solid var(--neon); outline-offset: -3px; }
.cover-art { display: block; aspect-ratio: 3 / 4; overflow: hidden; background: #0a0f16; }
.art { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
.cover:hover .art, .cover:focus-within .art { transform: scale(1.045); }
.art-fallback { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.8rem; background: radial-gradient(120% 90% at 50% 20%, #12304f, #07090d); color: var(--silver); text-align: center; padding: 1rem; aspect-ratio: 3 / 4; }
.art-fallback b { font: 700 1rem var(--display); }
.cover-meta { position: relative; display: block; min-height: 7.4rem; padding: 0.85rem 1rem 1rem; }
.cover-title { display: block; font: 700 1.02rem var(--display); line-height: 1.25; letter-spacing: -0.01em; }
.cover-sub { display: block; margin-top: 0.15rem; color: var(--muted); font-size: 0.82rem; }
.cover-stats { display: flex; flex-wrap: wrap; gap: 0.2rem 0.7rem; margin-top: 0.35rem; color: var(--grey); font-size: 0.76rem; }
.cover-launch {
  position: absolute; left: 0.8rem; right: 0.8rem; bottom: 0.8rem; height: 40px;
  display: flex; align-items: center; justify-content: center; gap: 0.5rem;
  background: linear-gradient(135deg, #00d4ff, #2563eb); color: #021018; border-radius: 12px;
  font: 700 0.9rem var(--display); text-decoration: none !important;
  opacity: 0; transform: translateY(8px); pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
}
.cover:hover, .cover:focus-within {
  transform: translateY(-6px); border-color: rgba(0, 212, 255, 0.5);
  box-shadow: 0 30px 50px -20px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(0, 212, 255, 0.18), 0 0 34px -6px rgba(0, 212, 255, 0.35);
}
.cover:hover .cover-launch, .cover:focus-within .cover-launch { opacity: 1; transform: none; pointer-events: auto; box-shadow: 0 8px 22px -8px rgba(0, 212, 255, 0.7); }
.cover-launch:hover { filter: brightness(1.12); }
.cover-launch:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
@media (hover: none) {
  .cover-launch { opacity: 1; transform: none; pointer-events: auto; }
  .cover:hover { transform: none; }
}
html[data-glow='off'] .cover:hover, html[data-glow='off'] .cover:focus-within { box-shadow: var(--shadow); }

.banner-art { position: relative; overflow: hidden; display: flex; justify-content: center; align-items: center; padding: 1.4rem; border: 1px solid var(--line); border-radius: 22px; background: #0a0f16; box-shadow: var(--shadow); }
.banner-art::before { content: ''; position: absolute; inset: -30px; background: var(--art, none) center / cover; filter: blur(34px) saturate(1.3); opacity: 0.55; transform: scale(1.1); }
.banner-art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7, 9, 13, 0.2), rgba(7, 9, 13, 0.65)); }
.banner-card { position: relative; z-index: 1; width: 150px; aspect-ratio: 3 / 4; border-radius: 16px; overflow: hidden; border: 1px solid rgba(0, 212, 255, 0.4); box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.9), 0 0 40px -8px rgba(0, 212, 255, 0.4); }
.banner-card .art { transition: none; }
.btn.launch { display: inline-flex; gap: 0.55rem; background: linear-gradient(135deg, #00d4ff, #2563eb); border: 0; color: #021018; font: 700 1.05rem var(--display); letter-spacing: 0; padding: 0.85rem 1.5rem; box-shadow: 0 14px 30px -12px rgba(0, 212, 255, 0.7); }
.btn.launch:hover { background: linear-gradient(135deg, #5fe6ff, #3b82f6); box-shadow: 0 16px 36px -10px rgba(0, 212, 255, 0.85); }
.btn.launch:active { transform: translateY(1px); box-shadow: 0 8px 18px -10px rgba(0, 212, 255, 0.7); }
html[data-glow='off'] .btn.launch, html[data-glow='off'] .btn.launch:hover { box-shadow: none; }
.ver.on { border-color: var(--neon); box-shadow: inset 3px 0 0 var(--neon); }
.ver-tag { color: var(--neon); }

.bar { height: 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.07); overflow: hidden; }
.bar.big { height: 10px; }
.bar span { display: block; height: 100%; width: 100%; transform-origin: left; background: linear-gradient(90deg, #00d4ff, #2563eb); border-radius: inherit; transition: transform 0.5s ease; }

.ach-summary { display: flex; flex-direction: column; gap: 0.6rem; margin-bottom: 1rem; }
.ach-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
.ach { display: flex; gap: 0.9rem; padding: 1rem 1.1rem; border-radius: 18px; background: linear-gradient(180deg, #121925, #0c1118); border: 1px solid var(--line); box-shadow: var(--shadow); }
.ach.on { border-color: rgba(0, 212, 255, 0.35); box-shadow: var(--shadow), 0 0 30px -12px rgba(0, 212, 255, 0.35); }
.ach.off { opacity: 0.82; }
.ach-ico { flex: none; width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; background: rgba(255, 255, 255, 0.04); color: var(--grey); border: 1px solid var(--line); }
.ach.on .ach-ico { color: #021018; background: linear-gradient(135deg, #00d4ff, #2563eb); border-color: transparent; }
.ach-ico svg { width: 24px; height: 24px; }
.ach-body { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 0.35rem; }
.ach-body h3 { margin: 0; font-size: 1rem; }
.ach-body p { margin: 0; color: var(--muted); font-size: 0.86rem; }
.ach-body small { color: var(--grey); font-size: 0.78rem; }
.ach.on .ach-body small { color: var(--neon); }

.ach-toast-wrap { position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 70; width: min(360px, calc(100vw - 2.5rem)); pointer-events: none; }
.ach-toast {
  pointer-events: auto; position: relative; display: flex; align-items: center; gap: 0.85rem; padding: 0.8rem 0.9rem 0.8rem 1rem;
  background: rgba(14, 19, 27, 0.94); backdrop-filter: blur(14px);
  border: 1px solid rgba(0, 212, 255, 0.4); border-radius: 16px; overflow: hidden;
  box-shadow: 0 24px 50px -16px rgba(0, 0, 0, 0.9), 0 0 36px -8px rgba(0, 212, 255, 0.35);
  animation: toast-in 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.ach-toast::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: linear-gradient(180deg, #00d4ff, #2563eb); }
@keyframes toast-in { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: none; } }
.ach-toast-ico { flex: none; width: 42px; height: 42px; border-radius: 12px; display: grid; place-items: center; color: #021018; background: linear-gradient(135deg, #00d4ff, #2563eb); }
.ach-toast-ico svg { width: 22px; height: 22px; }
.ach-toast-text { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.3; }
.ach-toast-text small { color: var(--neon); font-weight: 600; font-size: 0.74rem; }
.ach-toast-text b { font: 700 0.98rem var(--display); }
.ach-toast-text span { color: var(--muted); font-size: 0.8rem; }
.ach-toast-x { flex: none; align-self: flex-start; background: none; border: 0; color: var(--muted); cursor: pointer; padding: 2px; border-radius: 6px; }
.ach-toast-x:hover { color: var(--text); }

.releases { display: flex; flex-direction: column; gap: 1.1rem; max-width: 820px; }
.release { padding: 1.4rem 1.5rem; border-radius: 20px; background: linear-gradient(180deg, #121925, #0c1118); }
.release-head { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
.release-head h2 { margin: 0; font-size: 1.35rem; }
.release-head time { margin-left: auto; }
.change-group { display: grid; grid-template-columns: 6.5rem 1fr; gap: 0.75rem; padding-top: 0.9rem; margin-top: 0.9rem; border-top: 1px solid var(--line); }
.change-group ul { margin: 0; padding-left: 1.1rem; display: flex; flex-direction: column; gap: 0.4rem; color: var(--silver); }
.tag { align-self: start; justify-self: start; font: 600 0.76rem var(--body); border-radius: 999px; padding: 0.15rem 0.7rem; border: 1px solid var(--line); }
.tag.new { color: #7ff0d6; border-color: rgba(45, 212, 191, 0.45); background: rgba(45, 212, 191, 0.08); }
.tag.redesigned { color: var(--neon); border-color: rgba(0, 212, 255, 0.45); background: rgba(0, 212, 255, 0.08); }
.tag.improved { color: #93b4ff; border-color: rgba(96, 135, 255, 0.45); background: rgba(37, 99, 235, 0.12); }

.loader { display: inline-flex; align-items: center; gap: 0.8rem; color: var(--muted); font-size: 0.9rem; }
.loader.block { display: flex; justify-content: center; padding: 2.5rem 1rem; }
.loader-lane { position: relative; width: 120px; height: 30px; overflow: hidden; flex: none; }
.loader-trail { position: absolute; left: 0; right: 0; top: 50%; height: 2px; transform: translateY(-50%); background: linear-gradient(90deg, transparent, rgba(0, 212, 255, 0.5), transparent); opacity: 0.5; }
.loader-ship { position: absolute; left: 0; top: 50%; display: block; width: 26px; height: 26px; transform: translate(48px, -50%) rotate(90deg); animation: fly 2.2s ease-in-out infinite; }
@keyframes fly {
  0% { transform: translate(-30px, -50%) rotate(90deg); opacity: 0; }
  18% { opacity: 1; }
  50% { transform: translate(48px, -62%) rotate(90deg); }
  82% { opacity: 1; }
  100% { transform: translate(128px, -50%) rotate(90deg); opacity: 0; }
}

.lost { min-height: 66vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 0.4rem; padding: 2rem 0; }
.lost-orbit { position: relative; width: 190px; height: 190px; margin-bottom: 0.5rem; animation: orbit 26s linear infinite; }
.lost-orbit::before { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 1px dashed rgba(0, 212, 255, 0.3); }
.lost-planet { position: absolute; inset: 62px; border-radius: 50%; background: radial-gradient(circle at 32% 28%, #2a6bb8, #0b1a33 70%); box-shadow: 0 0 40px -6px rgba(0, 212, 255, 0.5); }
.lost-ship { position: absolute; left: 50%; top: -22px; margin-left: -22px; display: block; animation: orbit 26s linear infinite reverse; }
@keyframes orbit { to { transform: rotate(360deg); } }
.lost-code { margin: 0; font: 800 clamp(5rem, 16vw, 9rem)/1 var(--display); letter-spacing: -0.04em; background: linear-gradient(180deg, #7fe3ff, #2563eb 70%, #0a2a5c); -webkit-background-clip: text; background-clip: text; color: transparent; }
.lost-title { margin: 0; font-size: clamp(1.6rem, 4vw, 2.4rem); }
.lost-text { max-width: 44ch; color: var(--muted); margin: 0.3rem 0 1rem; }

.modal-back { position: fixed; inset: 0; z-index: 50; display: grid; place-items: center; padding: 1rem; overflow-y: auto; background: radial-gradient(90% 70% at 50% 20%, rgba(11, 42, 82, 0.55), rgba(5, 7, 10, 0.9) 70%); backdrop-filter: blur(6px); }
.auth-orbit { position: fixed; inset: 0; pointer-events: none; overflow: hidden; }
.auth-orbit i { position: absolute; left: 50%; top: 50%; border-radius: 50%; border: 1px solid rgba(0, 212, 255, 0.13); transform: translate(-50%, -50%); animation: spin 90s linear infinite; }
.auth-orbit i:nth-child(1) { width: 560px; height: 560px; }
.auth-orbit i:nth-child(2) { width: 860px; height: 860px; animation-duration: 140s; animation-direction: reverse; }
.auth-orbit i:nth-child(3) { width: 1200px; height: 1200px; animation-duration: 200s; }
.auth-orbit i:nth-child(2)::after, .auth-orbit i:nth-child(1)::after { content: ''; position: absolute; top: -3px; left: 50%; width: 6px; height: 6px; border-radius: 50%; background: #7fe3ff; box-shadow: 0 0 12px #00d4ff; }
@keyframes spin { from { transform: translate(-50%, -50%) rotate(0); } to { transform: translate(-50%, -50%) rotate(360deg); } }
.modal { background: rgba(14, 19, 27, 0.9); backdrop-filter: blur(16px); border: 1px solid rgba(0, 212, 255, 0.2); border-radius: 22px; padding: 1.6rem; box-shadow: 0 40px 90px -30px rgba(0, 0, 0, 0.95), 0 0 60px -20px rgba(0, 212, 255, 0.3); }
.modal::before { border-radius: 22px 22px 0 0; background: linear-gradient(90deg, #00d4ff, #2563eb, transparent); }
.modal-brand { display: flex; justify-content: center; margin-bottom: 1rem; }
.modal input:not([type='range']):not([type='checkbox']) { background: rgba(7, 9, 13, 0.7); border-color: var(--line); }
.modal .btn { background: rgba(255, 255, 255, 0.04); border-color: var(--line); }
.modal .btn.primary { background: linear-gradient(135deg, #00d4ff, #2563eb); border: 0; color: #021018; }
.modal .btn.primary:hover { background: linear-gradient(135deg, #5fe6ff, #3b82f6); }
.modal .hint.bad { color: var(--red); }

.toast { border-radius: 14px; background: rgba(14, 19, 27, 0.94); }

@media (max-width: 760px) {
  .app { grid-template-columns: minmax(0, 1fr); }
  .sidebar, .sidebar[data-open='true'] { margin: 0; border-radius: 20px 20px 0 0; height: auto; top: auto; background: rgba(14, 19, 27, 0.92); }
  .side-pill { display: none; }
  .side-item.active { box-shadow: inset 0 2px 0 var(--neon); background: rgba(0, 212, 255, 0.08); }
  .ach-toast-wrap { right: 0.75rem; bottom: 5rem; width: calc(100vw - 1.5rem); }
  .change-group { grid-template-columns: 1fr; gap: 0.5rem; }
  .release-head time { margin-left: 0; width: 100%; }
  .library { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.9rem; }
  .banner-card { width: 120px; }
  .cover-meta { min-height: 6.8rem; }
}

.sidebar[data-open='true'] { width: 264px; }
.lib-bar .search { width: auto; }
.cover-meta { min-height: 6.4rem; }
.banner-card { width: 200px; }
@media (max-width: 760px) { .banner-card { width: 150px; } .cover-meta { min-height: 6.4rem; } }
.acct .btn { white-space: nowrap; }
@media (max-width: 760px) { .acct .btn { padding: 0.4rem 0.75rem; font-size: 0.85rem; } .acct { gap: 0.35rem; } }

/* =====================================================================
   Astra Strike — HUD additions & polish
   ===================================================================== */

.fps-dmg-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 3;
}
.dmg-num {
  position: absolute;
  transform: translate(-50%, -50%);
  font: 700 0.9rem var(--display);
  color: #e6f1fa;
  text-shadow: 0 0 6px #000, 0 0 2px #000;
  animation: dmg-rise 0.7s ease-out forwards;
  pointer-events: none;
}
.dmg-num.head { color: var(--red); font-size: 1.1rem; }
@keyframes dmg-rise {
  0%   { opacity: 0; transform: translate(-50%, -20%) scale(0.8); }
  20%  { opacity: 1; transform: translate(-50%, -50%) scale(1.05); }
  100% { opacity: 0; transform: translate(-50%, -110%) scale(0.9); }
}

.fps-kill-feed {
  position: absolute;
  top: 0.6rem;
  right: 0.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  align-items: flex-end;
  pointer-events: none;
  z-index: 4;
}
.kill-feed-item {
  background: rgba(10, 12, 15, 0.72);
  border: 1px solid rgba(0, 212, 255, 0.35);
  color: var(--silver);
  border-radius: 6px;
  padding: 0.2rem 0.55rem;
  font: 500 0.78rem var(--body);
  animation: feed-in 0.2s ease-out;
}
@keyframes feed-in { from { opacity: 0; transform: translateX(8px); } to { opacity: 1; transform: none; } }

/* Sniper scope */
.fps-scope {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  background: radial-gradient(circle at 50% 50%, transparent 34%, rgba(0, 0, 0, 0.92) 42%, #000 60%);
}
.fps-scope-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(78vh, 78vw);
  height: min(78vh, 78vw);
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 2px solid rgba(0, 212, 255, 0.18);
  box-shadow: inset 0 0 60px rgba(0, 212, 255, 0.12);
}
.fps-scope-cross { position: absolute; top: 50%; left: 50%; width: 0; height: 0; }
.fps-scope-cross i {
  position: absolute;
  background: #7dd3fc;
  box-shadow: 0 0 3px #000;
}
.fps-scope-cross i:nth-child(1) { width: 1px; height: 26px; left: -0.5px; top: -38px; }
.fps-scope-cross i:nth-child(2) { width: 1px; height: 26px; left: -0.5px; top: 12px; }
.fps-scope-cross i:nth-child(3) { width: 26px; height: 1px; left: -38px; top: -0.5px; }
.fps-scope-cross i:nth-child(4) { width: 26px; height: 1px; left: 12px; top: -0.5px; }

.fps-swap-banner {
  position: absolute;
  top: 16%;
  left: 50%;
  transform: translateX(-50%);
  font: 700 1.1rem var(--display);
  color: var(--neon);
  padding: 0.25rem 0.9rem;
  border: 1px solid rgba(0, 212, 255, 0.35);
  border-radius: 999px;
  background: rgba(10, 12, 15, 0.6);
  text-shadow: 0 0 8px rgba(0, 212, 255, 0.6);
  pointer-events: none;
}

.fps-reload {
  position: absolute;
  left: 50%;
  top: 58%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  pointer-events: none;
  z-index: 4;
}
.fps-reload-bar {
  width: 120px;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.fps-reload-bar span {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: left center;
  background: linear-gradient(90deg, #00d4ff, #2563eb);
  transition: transform 0.05s linear;
}
.fps-reload small {
  font: 600 0.68rem var(--display);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--neon);
}

/* =====================================================================
   Hotbar — clean, organized, tight
   ===================================================================== */
.fps-hotbar {
  position: absolute;
  left: 50%;
  bottom: 0.55rem;
  transform: translateX(-50%);
  display: flex;
  gap: 0.45rem;
  pointer-events: auto;
  z-index: 4;
  padding: 0.35rem;
  background: rgba(10, 12, 15, 0.55);
  border: 1px solid var(--line);
  border-radius: 14px;
  backdrop-filter: blur(6px);
}
.fps-slot {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.32rem 0.55rem 0.32rem 0.45rem;
  background: rgba(18, 25, 37, 0.9);
  border: 1px solid var(--line);
  border-radius: 10px;
  color: var(--silver);
  font: 600 0.72rem var(--display);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease;
  min-width: 92px;
}
.fps-slot:hover { border-color: rgba(0, 212, 255, 0.45); }
.fps-slot.active {
  border-color: var(--neon);
  background: rgba(0, 212, 255, 0.14);
  color: var(--neon);
  transform: translateY(-2px);
  box-shadow: 0 0 18px -6px rgba(0, 212, 255, 0.6), inset 0 0 0 1px rgba(0, 212, 255, 0.25);
}
.fps-slot.low .fps-slot-ammo { color: var(--red); }
.fps-slot.reloading .fps-slot-ammo { color: #ffb45a; animation: low-ammo 0.8s ease-in-out infinite alternate; }
.fps-slot-key {
  display: inline-grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid var(--line);
  font: 800 0.66rem var(--display);
  color: var(--silver);
}
.fps-slot.active .fps-slot-key { background: var(--neon); color: #03121a; border-color: var(--neon); }
.fps-slot-info { display: flex; flex-direction: column; align-items: flex-start; gap: 0.15rem; min-width: 0; }
.fps-slot-info b { font: 700 0.72rem var(--display); letter-spacing: 0.02em; }
.fps-slot-pips { display: inline-flex; gap: 1px; }
.fps-slot-pips i { width: 3px; height: 6px; border-radius: 1px; background: rgba(255, 255, 255, 0.14); }
.fps-slot-pips i.on { background: var(--silver); }
.fps-slot.active .fps-slot-pips i.on { background: var(--neon); }
.fps-slot-ammo {
  margin-left: auto;
  font: 700 0.78rem var(--display);
  color: var(--text);
  min-width: 1.5em;
  text-align: right;
}
.fps-slot.active .fps-slot-ammo { color: var(--neon); }

@media (max-width: 760px) {
  .fps-hotbar { bottom: 0.35rem; gap: 0.3rem; padding: 0.25rem; }
  .fps-slot { padding: 0.25rem 0.4rem; min-width: 0; gap: 0.3rem; }
  .fps-slot-info b { display: none; }
  .fps-slot-pips { display: none; }
  .fps-slot-ammo { font-size: 0.7rem; }
}

/* =====================================================================
   Fullscreen stage — one authoritative block
   ===================================================================== */

.stage:fullscreen,
.stage:-webkit-full-screen,
.stage.is-fullscreen {
  position: fixed;
  inset: 0;
  width: 100vw !important;
  width: 100dvw !important;
  height: 100vh !important;
  height: 100dvh !important;
  max-width: none !important;
  max-height: none !important;
  margin: 0 !important;
  padding: 12px !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: #060911 !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: center !important;
  justify-content: center !important;
  overflow: hidden !important;
  z-index: 9999;
  padding-top: calc(12px + env(safe-area-inset-top)) !important;
  padding-right: calc(12px + env(safe-area-inset-right)) !important;
  padding-bottom: calc(12px + env(safe-area-inset-bottom)) !important;
  padding-left: calc(12px + env(safe-area-inset-left)) !important;
}

.stage:fullscreen > *,
.stage:-webkit-full-screen > *,
.stage.is-fullscreen > * {
  max-width: 100% !important;
  max-height: 100% !important;
  min-height: 0 !important;
  flex-shrink: 0;
}

.stage:fullscreen .snake,
.stage:-webkit-full-screen .snake,
.stage.is-fullscreen .snake,
.stage:fullscreen .reflex,
.stage:-webkit-full-screen .reflex,
.stage.is-fullscreen .reflex {
  width: min(96vw, 96vh) !important;
  max-width: 100% !important;
  max-height: 100% !important;
  display: flex !important;
  flex-direction: column !important;
  align-items: stretch !important;
  justify-content: flex-start !important;
  flex: 0 1 auto !important;
}

.stage:fullscreen .stats-row,
.stage:-webkit-full-screen .stats-row,
.stage.is-fullscreen .stats-row {
  flex: 0 0 auto;
  margin-bottom: 8px;
}

.stage:fullscreen .canvas-wrap,
.stage:-webkit-full-screen .canvas-wrap,
.stage.is-fullscreen .canvas-wrap {
  position: relative !important;
  flex: 1 1 0 !important;
  min-height: 0 !important;
  width: 100% !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}

.stage:fullscreen .canvas-wrap > canvas,
.stage:-webkit-full-screen .canvas-wrap > canvas,
.stage.is-fullscreen .canvas-wrap > canvas,
.stage:fullscreen .snake canvas,
.stage:-webkit-full-screen .snake canvas,
.stage.is-fullscreen .snake canvas,
.stage:fullscreen > div > canvas,
.stage:-webkit-full-screen > div > canvas,
.stage.is-fullscreen > div > canvas {
  display: block !important;
  width: auto !important;
  height: auto !important;
  max-width: 100% !important;
  max-height: 100% !important;
  object-fit: contain !important;
  aspect-ratio: 1 / 1;
}

.stage:fullscreen .fps,
.stage:-webkit-full-screen .fps,
.stage.is-fullscreen .fps {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  display: flex !important;
  flex-direction: column !important;
  flex: 1 1 auto !important;
  min-height: 0 !important;
}

.stage:fullscreen .fps-view,
.stage:-webkit-full-screen .fps-view,
.stage.is-fullscreen .fps-view {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  aspect-ratio: auto !important;
  flex: 1 1 auto !important;
  min-height: 0 !important;
}

.stage:fullscreen .fps-view canvas,
.stage:-webkit-full-screen .fps-view canvas,
.stage.is-fullscreen .fps-view canvas {
  width: 100% !important;
  height: 100% !important;
  display: block !important;
}

.stage:fullscreen > div > iframe,
.stage:-webkit-full-screen > div > iframe,
.stage.is-fullscreen > div > iframe {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  max-height: 100% !important;
  border: 0 !important;
  flex: 1 1 auto !important;
}
