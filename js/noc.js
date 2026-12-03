/* NOC wall: every lab, project, competition and cert as a monitoring sensor.
   Loaded by main.js only when the view is opened (nav "NOC", console "noc",
   or ?mode=noc). Status comes from the data: stage 'paused' is grey, any other
   stage or a status is amber, everything else is up. No made-up metrics:
   each tile has a plain status line instead of a graph. */
(function () {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LABEL = { up: 'up', warn: 'warning', paused: 'paused' };

  function tile(t) {
    return `<li><button type="button" class="noc-tile s-${t.st}" data-view-go="${esc(t.id)}" ` +
      `aria-label="${esc(t.name)}, ${esc(t.type)}, ${LABEL[t.st]}. Show it on the page">` +
      `<span class="nt-row"><span class="nt-st"><i aria-hidden="true"></i>${LABEL[t.st]}</span><span class="nt-type">${esc(t.type)}</span></span>` +
      `<span class="nt-name">${esc(t.name)}</span>` +
      `<span class="nt-line">${esc(t.line)}</span>` +
      `<span class="nt-det">${esc(t.det)}</span></button></li>`;
  }

  function render(host, data, opts) {
    const projSt = (p) => (p.stage === 'paused' ? 'paused' : p.stage || p.status ? 'warn' : 'up');
    const line = (st, p, since) => (st === 'paused' ? 'paused · nothing built yet' : st === 'warn' ? (p && (p.stage || p.status)) || 'in progress' : since ? 'up since ' + since : 'up · done');
    const groups = [
      { name: 'labs', items: data.labs.map((l) => ({ id: l.id, name: l.name, st: 'up', line: line('up'), type: 'lab' + (l.course ? ' · ' + l.course : ''), det: l.tags.join(' · ') })) },
      { name: 'projects', items: data.projects.filter((p) => p.group !== 'Competitions').map((p) => ({
        id: p.id, name: p.name, st: projSt(p), line: line(projSt(p), p, p.when), type: p.group.toLowerCase(), det: p.context })) },
      { name: 'competitions', items: data.projects.filter((p) => p.group === 'Competitions').map((p) => ({
        id: p.id, name: p.name, st: projSt(p), line: line(projSt(p), p, p.when), type: 'competition', det: p.context })) },
      { name: 'certs', items: data.certs.map((c) => ({ id: c.id, name: c.name, st: 'up', line: line('up', null, c.date), type: 'cert' + (c.note ? ' · ' + c.note : ''), det: c.note ? 'course completed' : 'certified' })) }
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
      `<p class="noc-key">green up = done · amber warning = in progress or pending · grey paused = nothing built yet · click a sensor to see it on the page</p>` +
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
