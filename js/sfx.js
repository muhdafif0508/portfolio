/* UI blips (Web Audio). Specials: dispatch CustomEvent('sfx', {detail: name}) on document */
(function () {
  const VOL = 0.05; // master volume: peak gain, 0 to 1
  const D = document, KEY = 'sound', SEL = 'button, a[href], [role="button"]', HOV = SEL + ', .tool', now = () => performance.now();
  let ctx, on = true, lastHov = 0, hovEl, lastFx = -1e9;
  try { const s = localStorage.getItem(KEY); on = s ? s === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function note(f, at, dur, vol, type, to) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), p = g.gain;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(VOL * vol, t + 0.004);
    p.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.01);
  }
  const tri = (f, at, d, v, to) => note(f, at, d, v, 'triangle', to);
  const two = (a, b, d, v) => () => { tri(a, 0, d, v); tri(b, d + 0.005, d + 0.01, v); };
  const SOUNDS = {
    hover: () => note(2400, 0, 0.02, 0.3),
    click: () => tri(1100, 0, 0.035, 0.8, 850),
    cv: two(1320, 1760, 0.04, 0.7),
    solve: two(784, 1175, 0.05, 0.8),
    ok: two(988, 1319, 0.04, 0.7),
    no: () => tri(220, 0, 0.06, 0.9, 165),
    unlock: () => [1047, 1319, 1568].forEach((f, i) => tri(f, i * 0.05, 0.045, 0.7))
  };
  function play(n) {
    if (on && ctx && ctx.state === 'running' && !D.hidden && SOUNDS[n]) try { SOUNDS[n](); } catch (e) {}
  }
  // touch is a user gesture only on release, so skip touch pointerdown
  function wake(e) {
    if (D.hidden || (e.type === 'pointerdown' && e.pointerType === 'touch')) return;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!ctx && A) try { ctx = new A(); } catch (x) { return; }
    if (ctx && on && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  ['pointerdown', 'pointerup', 'keydown'].forEach((t) => addEventListener(t, wake, true));

  function hover(el) {
    if (!el || el === hovEl || now() - lastHov < 60) return;
    hovEl = el; lastHov = now();
    play('hover');
  }
  D.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') hover(e.target.closest(HOV)); });
  D.addEventListener('pointerout', (e) => { if (hovEl && !hovEl.contains(e.relatedTarget)) hovEl = null; });
  D.addEventListener('focusin', (e) => {
    const el = e.target.closest && e.target.closest(SEL);
    if (el && el.matches(':focus-visible')) { hovEl = null; hover(el); }
  });
  // a special sound within 50ms replaces the plain click
  D.addEventListener('click', (e) => { if (e.target.closest(SEL)) setTimeout(() => { if (now() - lastFx > 50) play('click'); }); });
  D.addEventListener('sfx', (e) => { lastFx = now(); play(e.detail); });
  D.addEventListener('visibilitychange', () => { if (ctx) (D.hidden || !on ? ctx.suspend() : ctx.resume()).catch(() => {}); });

  const btn = D.getElementById('sfxBtn');
  function set(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    if (btn) btn.setAttribute('aria-pressed', on);
    if (ctx) (on ? ctx.resume() : ctx.suspend()).catch(() => {});
  }
  if (btn) { btn.setAttribute('aria-pressed', on); btn.onclick = () => set(!on); }
  window.SFX = { play, set, isOn: () => on };
})();
