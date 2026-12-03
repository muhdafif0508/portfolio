/* Subnet "challenge me": five random questions against the clock.
   Loaded by main.js only when a challenge starts. One question of each kind:
   network address, broadcast, usable hosts, mask from CIDR, and which subnet
   an IP belongs to (multiple choice). Best score lives in localStorage. */
(function () {
  'use strict';
  const BEST_KEY = 'subnet-best';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const ipStr = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  const maskOf = (c) => (c === 0 ? 0 : (0xFFFFFFFF << (32 - c)) >>> 0);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // private ranges only, so nothing looks like a real public network
  function randIp() {
    const k = rnd(0, 2);
    if (k === 0) return (10 << 24 >>> 0) + rnd(0, 0xFFFFFF);
    if (k === 1) return ((172 << 24) >>> 0) + ((rnd(16, 31) << 16) >>> 0) + rnd(0, 0xFFFF);
    return ((192 << 24) >>> 0) + ((168 << 16) >>> 0) + rnd(0, 0xFFFF);
  }
  const normIp = (s) => s.trim().replace(/\/\d+$/, '').replace(/\s+/g, '');
  const normNum = (s) => s.trim().replace(/[,\s]/g, '');

  const MAKERS = {
    network() {
      const ip = randIp(), c = rnd(17, 29), net = (ip & maskOf(c)) >>> 0;
      return { kind: 'network address', q: `Network address of <b>${ipStr(ip)}/${c}</b>?`, a: ipStr(net), check: (s) => normIp(s) === ipStr(net), ph: 'e.g. 10.0.0.0' };
    },
    broadcast() {
      const ip = randIp(), c = rnd(17, 29), bc = ((ip & maskOf(c)) | (~maskOf(c) >>> 0)) >>> 0;
      return { kind: 'broadcast', q: `Broadcast address of <b>${ipStr(ip)}/${c}</b>?`, a: ipStr(bc), check: (s) => normIp(s) === ipStr(bc), ph: 'e.g. 10.0.0.255' };
    },
    hosts() {
      const c = rnd(19, 30), n = Math.pow(2, 32 - c) - 2;
      return { kind: 'usable hosts', q: `How many usable hosts in a <b>/${c}</b>?`, a: n.toLocaleString('en-US'), check: (s) => normNum(s) === String(n), ph: 'a number', num: true };
    },
    mask() {
      const c = rnd(8, 30);
      return { kind: 'mask from CIDR', q: `<b>/${c}</b> as a dotted subnet mask?`, a: ipStr(maskOf(c)), check: (s) => normIp(s) === ipStr(maskOf(c)), ph: 'e.g. 255.255.255.0' };
    },
    which() {
      const c = rnd(26, 28), size = Math.pow(2, 32 - c);
      const ip = randIp(), net = (ip & maskOf(c)) >>> 0;
      // the right subnet plus its neighbours, all inside the same /24 where possible
      const block = (ip & maskOf(24)) >>> 0, per = 256 / size;
      const idx = (net - block) / size;
      const picks = new Set([idx]);
      while (picks.size < Math.min(4, per)) picks.add(rnd(0, per - 1));
      const opts = shuffle([...picks].map((k) => `${ipStr(block + k * size)}/${c}`));
      const right = `${ipStr(net)}/${c}`;
      return { kind: 'which subnet', q: `Which subnet is <b>${ipStr(ip)}</b> in?`, a: right, opts, check: (s) => s === right };
    }
  };

  function readBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY)) || null; } catch (e) { return null; } }
  const better = (a, b) => !b || a.score > b.score || (a.score === b.score && a.time < b.time);

  function start(host, opts) {
    const qs = shuffle(Object.keys(MAKERS)).map((k) => MAKERS[k]());
    let i = 0, score = 0, t0 = performance.now(), timer = 0, locked = false;
    const target = opts.target || null;
    host.innerHTML =
      `<div class="sq-head mono"><span class="sq-step"></span><span class="sq-time" aria-hidden="true">0.0s</span>` +
      `<button type="button" class="sq-quit">quit <kbd>esc</kbd></button></div>` +
      (target ? `<p class="sq-target mono">to beat: ${target.score}/5 in ${target.time}s</p>` : '') +
      `<div class="sq-body"></div>`;
    const step = host.querySelector('.sq-step'), time = host.querySelector('.sq-time'), body = host.querySelector('.sq-body');
    const secs = () => (performance.now() - t0) / 1000;
    timer = setInterval(() => { time.textContent = secs().toFixed(1) + 's'; }, 100);

    function ask() {
      const q = qs[i];
      locked = false;
      step.textContent = `question ${i + 1}/5 · ${q.kind}`;
      const dots = qs.map((_, k) => `<i class="${k < i ? (qs[k].ok ? 'ok' : 'no') : k === i ? 'cur' : ''}"></i>`).join('');
      body.innerHTML = `<div class="sq-dots" aria-hidden="true">${dots}</div><p class="sq-q" id="sqQ">${q.q}</p>` +
        (q.opts
          ? `<div class="sq-opts" role="group" aria-labelledby="sqQ">${q.opts.map((o) => `<button type="button" class="sq-opt mono" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>`
          : `<form class="sq-form" autocomplete="off"><input class="mono" aria-labelledby="sqQ" spellcheck="false" autocapitalize="off" ${q.num ? 'inputmode="numeric"' : 'inputmode="decimal"'} placeholder="${q.ph}">` +
            `<button type="submit" class="sq-go mono">check</button></form>`) +
        `<p class="sq-fb" aria-live="polite"></p>`;
      if (q.opts) {
        body.querySelectorAll('.sq-opt').forEach((b) => b.addEventListener('click', () => answer(b.dataset.v, b)));
        body.querySelector('.sq-opt').focus({ preventScroll: true });
      } else {
        const f = body.querySelector('form'), inp = f.querySelector('input');
        f.addEventListener('submit', (e) => { e.preventDefault(); if (inp.value.trim()) answer(inp.value, inp); });
        inp.focus({ preventScroll: true });
      }
    }

    function answer(v, src) {
      if (locked) return;
      locked = true;
      const q = qs[i];
      q.ok = q.check(v);
      if (q.ok) score++;
      document.dispatchEvent(new CustomEvent('sfx', { detail: q.ok ? 'ok' : 'no' }));
      body.querySelectorAll('input, .sq-opt, .sq-go').forEach((x) => { x.disabled = true; });
      if (q.opts) body.querySelectorAll('.sq-opt').forEach((b) => b.classList.toggle('right', b.dataset.v === q.a));
      if (src && src.classList) src.classList.add(q.ok ? 'ok' : 'no');
      const fb = body.querySelector('.sq-fb');
      fb.className = 'sq-fb ' + (q.ok ? 'ok' : 'no');
      fb.textContent = q.ok ? 'correct' : `not quite: it's ${q.a}`;
      const next = document.createElement('button');
      next.type = 'button'; next.className = 'sq-next mono';
      next.textContent = i < 4 ? 'next →' : 'see score →';
      next.addEventListener('click', () => { i++; if (i < 5) ask(); else finish(); });
      fb.appendChild(next);
      next.focus({ preventScroll: true });
    }

    function finish() {
      clearInterval(timer);
      const t = Math.max(1, Math.round(secs()));
      const res = { score, time: t };
      const prev = readBest();
      const isBest = better(res, prev);
      if (isBest) try { localStorage.setItem(BEST_KEY, JSON.stringify(res)); } catch (e) {}
      opts.track && opts.track('subnet-challenge');
      step.textContent = 'challenge finished';
      time.textContent = t + 's';
      const beat = target ? (better(res, target) ? `You beat ${target.score}/5 in ${target.time}s.` : `Not quite ${target.score}/5 in ${target.time}s. Try again?`) : '';
      const dots = qs.map((q) => `<i class="${q.ok ? 'ok' : 'no'}"></i>`).join('');
      body.innerHTML =
        `<div class="sq-dots" aria-hidden="true">${dots}</div>` +
        `<p class="sq-score"><b>${score}/5</b> in <b>${t}s</b></p>` +
        `<p class="sq-best mono">${isBest ? 'new personal best' : `your best: ${prev.score}/5 in ${prev.time}s`}${beat ? ' · ' + esc(beat) : ''}</p>` +
        `<ul class="sq-review mono">${qs.map((q) => `<li class="${q.ok ? 'ok' : 'no'}"><span>${q.ok ? '✓' : '✗'}</span>${q.q.replace(/<\/?b>/g, '')} <em>${esc(q.a)}</em></li>`).join('')}</ul>` +
        `<div class="sq-acts"><button type="button" class="sq-share btn btn-primary">share score</button>` +
        `<button type="button" class="sq-again btn btn-ghost">again</button>` +
        `<button type="button" class="sq-back btn btn-link">back to calculator</button></div>` +
        `<p class="sq-shared mono" aria-live="polite"></p>`;
      const link = `${location.origin}${location.pathname}?subnet=${score}of5-${t}s`;
      const shared = body.querySelector('.sq-shared');
      body.querySelector('.sq-share').addEventListener('click', () => {
        const ok = () => { shared.textContent = 'Link copied: ' + link; };
        const show = () => { shared.textContent = 'Copy this link: ' + link; };
        if (navigator.clipboard) navigator.clipboard.writeText(link).then(ok, show); else show();
      });
      body.querySelector('.sq-again').addEventListener('click', () => start(host, opts));
      body.querySelector('.sq-back').addEventListener('click', quit);
      body.querySelector('.sq-share').focus({ preventScroll: true });
    }

    function quit() { clearInterval(timer); host.onkeydown = null; opts.onExit && opts.onExit(); }
    host.querySelector('.sq-quit').addEventListener('click', quit);
    host.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); quit(); } };
    ask();
  }

  window.SubnetQ = { start };
})();
