/* NOC wall: every lab, project, competition and cert as a monitoring sensor.
   Loaded by main.js only when the view is opened (nav "NOC", console "noc",
   or ?mode=noc). Status comes from the data: a project with a status is a
   warning (in progress), a concept is paused, everything else is up.
   The sparklines are decoration seeded from the name, not measurements. */
(function () {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LABEL = { up: 'up', warn: 'warning', paused: 'paused' };

  // small seeded generator so a tile's line looks the same on every visit
  function seed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000; };
  }
  function spark(name, st) {
    const r = seed(name), N = 24, pts = [];
    for (let i = 0; i < N; i++) {
      let v;
      if (st === 'paused') v = 10;
      else if (st === 'warn') v = 6 + r() * 8 + (r() > 0.8 ? 6 : 0) - (i / N) * 3;
      else v = 13 + r() * 4;
      pts.push(`${(i * 100 / (N - 1)).toFixed(1)},${(20 - v).toFixed(1)}`);
    }
    return `<svg class="nt-spark" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
      `<polyline points="${pts.join(' ')}" fill="none" vector-effect="non-scaling-stroke"${st === 'paused' ? ' stroke-dasharray="3 3"' : ''}/></svg>`;
  }

  function tile(t) {
    return `<li><button type="button" class="noc-tile s-${t.st}" data-view-go="${esc(t.id)}" ` +
      `aria-label="${esc(t.name)}, ${esc(t.type)}, ${LABEL[t.st]}. Show it on the page">` +
      `<span class="nt-row"><span class="nt-st"><i aria-hidden="true"></i>${LABEL[t.st]}</span><span class="nt-type">${esc(t.type)}</span></span>` +
      `<span class="nt-name">${esc(t.name)}</span>` +
      spark(t.name, t.st) +
      `<span class="nt-det">${esc(t.det)}</span></button></li>`;
  }

  function render(host, data, opts) {
    const projSt = (p) => (p.status ? 'warn' : /concept/i.test(p.context) ? 'paused' : 'up');
    const groups = [
      { name: 'labs', items: data.labs.map((l) => ({ id: l.id, name: l.name, st: 'up', type: 'lab' + (l.course ? ' · ' + l.course : ''), det: l.tags.join(' · ') })) },
      { name: 'projects', items: data.projects.filter((p) => p.group !== 'Competitions').map((p) => ({
        id: p.id, name: p.name, st: projSt(p), type: p.group.toLowerCase(), det: p.status ? `${p.status} · ${p.context}` : p.context })) },
      { name: 'competitions', items: data.projects.filter((p) => p.group === 'Competitions').map((p) => ({
        id: p.id, name: p.name, st: projSt(p), type: 'competition', det: p.context })) },
      { name: 'certs', items: data.certs.map((c) => ({ id: c.id, name: c.name, st: 'up', type: 'cert' + (c.note ? ' · ' + c.note : ''), det: 'since ' + c.date })) }
    ];
    const all = groups.flatMap((g) => g.items);
    const n = (st) => all.filter((t) => t.st === st).length;
    const up = n('up'), warn = n('warn'), paused = n('paused');
    host.innerHTML =
      `<div class="noc-in wrap">` +
      `<div class="noc-bar">` +
      `<h1 class="noc-title" tabindex="-1">afif-noc <span>· ${all.length} sensors</span></h1>` +
      `<p class="noc-sum" aria-live="polite">sensors: <b class="c-up">${up} up</b> / <b class="c-warn">${warn} warning</b>` +
      (paused ? ` / <b class="c-paused">${paused} paused</b>` : '') + `</p>` +
      `<span class="noc-clock" aria-hidden="true"></span>` +
      `<button type="button" class="noc-exit" data-view-exit>exit <kbd>esc</kbd></button>` +
      `</div>` +
      `<p class="noc-key">green up = done · amber warning = in progress · grey paused = concept · click a sensor to see it on the page</p>` +
      groups.filter((g) => g.items.length).map((g) => {
        const w = g.items.filter((t) => t.st === 'warn').length;
        return `<section class="noc-grp" aria-label="${g.name}"><h2 class="noc-h"><span>${g.name}</span>` +
          `<span>${g.items.length}${w ? ` · ${w} warning` : ''}</span></h2><ul class="noc-tiles">${g.items.map(tile).join('')}</ul></section>`;
      }).join('') +
      `</div>`;
    // poll clock, Malaysia time like the contact card
    const clock = host.querySelector('.noc-clock');
    const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    const tick = () => { if (!host.hidden) clock.textContent = 'last poll ' + fmt.format(new Date()) + ' MYT'; };
    tick(); setInterval(tick, 1000);
  }

  window.NocWall = { render };
})();
