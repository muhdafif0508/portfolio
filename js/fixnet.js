/* Fix my network: a small simulated network with one fault, driven from the
   site console. Loaded by main.js only when a visitor types "fix my network".
   Everything is JavaScript state and simple command parsing. Nothing real is
   touched; the outputs are modelled on Cisco IOS and Packet Tracer PCs. */
(function () {
  'use strict';

  /* ------------------------------------------------------------ addressing */
  const isIp = (s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split('.').every((o) => +o <= 255);
  const n32 = (ip) => ip.split('.').reduce((a, o) => ((a << 8) >>> 0) + +o, 0) >>> 0;
  const sameNet = (a, b, mask) => ((n32(a) & n32(mask)) >>> 0) === ((n32(b) & n32(mask)) >>> 0);
  const SRV = '10.0.99.10', GW = '10.0.20.1', V20 = '10.0.20.0', M24 = '255.255.255.0';
  const LIVE = ['10.0.20.1', '10.0.10.1', '10.0.99.1', SRV, '10.0.10.11'];   // R1's interfaces, the server, PC2
  const R1_IFS = [
    ['GigabitEthernet0/0', 'unassigned', 'unset'],
    ['GigabitEthernet0/0.10', '10.0.10.1', 'manual'],
    ['GigabitEthernet0/0.20', '10.0.20.1', 'manual'],
    ['GigabitEthernet0/1', '10.0.99.1', 'manual']
  ];
  const SW_PORTS = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => 'FastEthernet0/' + k);

  /* ------------------------------------------------------------ state */
  function base() {
    const vlanOf = {};
    SW_PORTS.forEach((p) => { vlanOf[p] = 1; });
    vlanOf['FastEthernet0/1'] = 20;   // PC1, students
    vlanOf['FastEthernet0/2'] = 10;   // PC2, staff
    return {
      vlanOf,
      vlans: { 1: 'default', 10: 'STAFF', 20: 'STUDENTS' },
      shut: {},
      acl: {
        STUDENT_IN: [
          { seq: 10, txt: 'permit tcp 10.0.20.0 0.0.0.255 host 10.0.99.10 eq www', hits: 14 },
          { seq: 20, txt: 'deny ip 10.0.20.0 0.0.0.255 10.0.10.0 0.0.0.255', hits: 3 },
          { seq: 30, txt: 'permit ip any any', hits: 212 }
        ]
      },
      aclOn: { 'GigabitEthernet0/0.20': 'STUDENT_IN' },
      pc1: { ip: '10.0.20.11', mask: M24, gw: GW }
    };
  }

  const SCENARIOS = [
    {
      id: 'vlan',
      ticket: 'PC1 (10.0.20.11) can\'t open http://10.0.99.10. The user says nothing works at all, not even the printer down the hall.',
      breakIt: (st) => { st.vlanOf['FastEthernet0/1'] = 10; },
      hints: [
        'PC1 can\'t even reach its own gateway. When a host can\'t leave its own subnet, start at layer 2.',
        'Connect to SW1 and run show vlan brief. Which VLAN is Fa0/1 (PC1) in, and which VLAN does 10.0.20.0/24 belong to?',
        'On SW1: configure terminal, interface fa0/1, switchport access vlan 20, end. Then ping 10.0.99.10 from PC1.'
      ],
      debrief: [
        'Bottom-up. PC1 can\'t ping its own gateway, so routing and ACLs aren\'t the problem yet: something is wrong at layer 2.',
        'show vlan brief on the access switch shows Fa0/1 in VLAN 10 (STAFF), but PC1\'s address is in the 10.0.20.0/24 subnet, which is VLAN 20.',
        'Move the port with switchport access vlan 20, confirm with a ping from PC1, then write memory so it survives a reload.',
        'Afterwards I\'d add a port description so the next person re-patching the switch knows what is plugged in where.'
      ]
    },
    {
      id: 'acl',
      ticket: 'PC1 (10.0.20.11) can ping the web server 10.0.99.10, but the page at http://10.0.99.10 won\'t load.',
      breakIt: (st) => { st.acl.STUDENT_IN[0] = { seq: 10, txt: 'deny tcp 10.0.20.0 0.0.0.255 host 10.0.99.10 eq www', hits: 9 }; },
      hints: [
        'Ping works, so layers 1 to 3 are fine. What on the path can block one port and let ICMP through?',
        'Connect to R1 and run show access-lists. Look for a line that matches www (TCP port 80) and see which comes first.',
        'On R1: configure terminal, ip access-list extended STUDENT_IN, no 10, end. Then curl http://10.0.99.10 from PC1.'
      ],
      debrief: [
        'Ping working rules out cabling, VLANs, addressing and routing, so the fault is a filter or the service itself.',
        'show access-lists on R1 shows line 10 denying www from the student subnet to the server, and its match counter goes up every time PC1 tries.',
        'I remove that one line rather than the whole ACL (or unbinding it from the interface), so line 20, which keeps students out of the staff VLAN, still applies.',
        'Then test the page again from PC1 and write memory.'
      ]
    },
    {
      id: 'gw',
      ticket: 'PC1 (10.0.20.11) can\'t open http://10.0.99.10. Other students on the same VLAN are fine.',
      breakIt: (st) => { st.pc1.gw = '10.0.20.254'; },
      hints: [
        'Only one host is broken, so the switch and router are probably fine. Look at the host itself.',
        'Connect to PC1 and run ipconfig. Compare its default gateway with R1\'s address on VLAN 20 (show ip interface brief on R1).',
        'On PC1: ipconfig 10.0.20.11 255.255.255.0 10.0.20.1. Then ping 10.0.99.10.'
      ],
      debrief: [
        'Other hosts on the VLAN work, so the switch, trunk and router are fine. The problem is specific to PC1.',
        'PC1 can reach its own subnet (ping 10.0.20.1 works) but nothing beyond it, which points at the default gateway.',
        'ipconfig shows 10.0.20.254, but R1\'s address on VLAN 20 is 10.0.20.1 (show ip interface brief). Fix the gateway on the host, or in the DHCP scope if the address came from there.',
        'Then ping past the subnet to confirm.'
      ]
    }
  ];

  /* ------------------------------------------------------------ ACLs */
  function parseRule(t) {
    const w = t.trim().toLowerCase().split(/\s+/);
    let i = 0;
    const act = w[i++];
    if (act !== 'permit' && act !== 'deny') return null;
    const proto = w[i++];
    if (!['ip', 'tcp', 'udp', 'icmp'].includes(proto)) return null;
    const spec = () => {
      const a = w[i++];
      if (a === 'any') return { net: 0, wc: 0xffffffff };
      if (a === 'host' && isIp(w[i] || '')) return { net: n32(w[i++]), wc: 0 };
      if (isIp(a || '') && isIp(w[i] || '')) return { net: n32(a), wc: n32(w[i++]) };
      throw new Error('bad address');
    };
    try {
      const src = spec(), dst = spec();
      let port = null;
      if (w[i] === 'eq') {
        const p = w[i + 1];
        port = p === 'www' || p === 'http' ? 80 : p === 'https' || p === '443' ? 443 : /^\d+$/.test(p || '') ? +p : null;
        if (!port || proto === 'ip' || proto === 'icmp') return null;
        i += 2;
      }
      if (i < w.length) return null;
      return { act, proto, src, dst, port };
    } catch (e) { return null; }
  }
  const specHas = (s, ip) => (((n32(ip) ^ s.net) & ~s.wc) >>> 0) === 0;
  // packets entering R1 from VLAN 20 go through the ACL bound to Gi0/0.20 (if any)
  function aclAllows(st, pkt, count) {
    const name = st.aclOn['GigabitEthernet0/0.20'];
    const list = name && st.acl[name];
    if (!list) return true;                       // nothing bound, or bound to an ACL that doesn't exist: IOS permits
    for (const r of list) {
      const p = parseRule(r.txt);
      if (!p) continue;
      const protoOk = p.proto === 'ip' || p.proto === pkt.proto;
      const portOk = p.port == null || p.port === pkt.port;
      if (protoOk && portOk && specHas(p.src, pkt.src) && specHas(p.dst, pkt.dst)) {
        if (count) r.hits++;
        return p.act === 'permit';
      }
    }
    return false;                                 // implicit deny at the end
  }

  /* ------------------------------------------------------------ reachability */
  const pc1Port = (st) => st.vlanOf['FastEthernet0/1'] === 20 && !st.shut['FastEthernet0/1'];
  const trunkUp = (st) => !st.shut['GigabitEthernet0/1@sw'] && !st.shut['GigabitEthernet0/0'] && !st.shut['GigabitEthernet0/0.20'];
  // from PC1: 'ok' | 'timeout' | 'unreach' (R1 filtered it and said so)
  function fromPc(st, dst, proto, port, count) {
    const pc = st.pc1;
    if (dst === pc.ip) return 'ok';
    if (!pc1Port(st) || !trunkUp(st) || !sameNet(pc.ip, V20, M24)) return 'timeout';
    const pkt = { proto, src: pc.ip, dst, port };
    if (sameNet(dst, pc.ip, pc.mask)) {
      if (dst !== GW) return 'timeout';
      return aclAllows(st, pkt, count) ? 'ok' : 'unreach';
    }
    if (pc.gw !== GW) return 'timeout';
    if (!LIVE.includes(dst)) return 'timeout';
    if (st.shut['GigabitEthernet0/1'] && dst.startsWith('10.0.99.') && dst !== '10.0.99.1') return 'timeout';
    return aclAllows(st, pkt, count) ? 'ok' : 'unreach';
  }
  function fromR1(st, dst) {
    if (LIVE.includes(dst)) return true;
    if (dst === st.pc1.ip && sameNet(dst, V20, M24)) return pc1Port(st) && trunkUp(st);
    return false;
  }
  const solved = (st) => fromPc(st, SRV, 'icmp', null, false) === 'ok' && fromPc(st, SRV, 'tcp', 80, false) === 'ok';

  /* ------------------------------------------------------------ IOS output */
  const pad = (s, n) => String(s).padEnd(n, ' ');
  const shortIf = (n) => n.replace('FastEthernet', 'Fa').replace('GigabitEthernet', 'Gi');
  function showVlanBrief(st) {
    const ids = Object.keys(st.vlans).map(Number).sort((a, b) => a - b);
    const out = ['', 'VLAN Name                             Status    Ports', '---- -------------------------------- --------- -------------------------------'];
    ids.forEach((v) => {
      const ports = SW_PORTS.filter((p) => st.vlanOf[p] === v).map(shortIf);
      const rows = [];
      for (let k = 0; k < Math.max(1, ports.length); k += 4) rows.push(ports.slice(k, k + 4).join(', '));
      out.push(pad(v, 5) + pad(st.vlans[v], 33) + pad('active', 10) + rows[0]);
      rows.slice(1).forEach((r) => out.push(pad('', 48) + r));
    });
    ['1002 fddi-default', '1003 token-ring-default', '1004 fddinet-default', '1005 trnet-default'].forEach((x) => {
      const [id, name] = x.split(' ');
      out.push(pad(id, 5) + pad(name, 33) + 'act/unsup');
    });
    return out;
  }
  const ipBriefHead = 'Interface              IP-Address      OK? Method Status                Protocol';
  const ipRow = (name, ip, method, up) =>
    pad(name, 23) + pad(ip, 16) + 'YES ' + pad(method, 7) + (up ? pad('up', 22) + 'up' : pad('administratively down', 22) + 'down');
  function showIpBrief(st, dev) {
    if (dev === 'r1') return [ipBriefHead].concat(R1_IFS.map(([n, ip, m]) => ipRow(n, ip, m, !st.shut[n])));
    return [ipBriefHead]
      .concat(SW_PORTS.map((p) => {
        const used = p === 'FastEthernet0/1' || p === 'FastEthernet0/2';
        if (st.shut[p]) return ipRow(p, 'unassigned', 'unset', false);
        return pad(p, 23) + pad('unassigned', 16) + 'YES unset  ' + (used ? pad('up', 22) + 'up' : pad('down', 22) + 'down');
      }))
      .concat([ipRow('GigabitEthernet0/1', 'unassigned', 'unset', !st.shut['GigabitEthernet0/1@sw']), ipRow('Vlan1', 'unassigned', 'unset', false)]);
  }
  function showAcl(st) {
    return Object.keys(st.acl).flatMap((name) => [`Extended IP access list ${name}`]
      .concat(st.acl[name].map((r) => `    ${r.seq} ${r.txt}${r.hits ? ` (${r.hits} match${r.hits === 1 ? '' : 'es'})` : ''}`)));
  }
  function showRun(st, dev) {
    let c;
    if (dev === 'r1') {
      c = ['!', 'version 15.4', 'hostname R1', '!', 'no ip domain-lookup', '!']
        .concat(R1_IFS.flatMap(([n, ip]) => {
          const sub = n.match(/\.(\d+)$/);
          return [`interface ${n}`]
            .concat(sub ? [` encapsulation dot1Q ${sub[1]}`] : [])
            .concat([ip === 'unassigned' ? ' no ip address' : ` ip address ${ip} 255.255.255.0`])
            .concat(st.aclOn[n] ? [` ip access-group ${st.aclOn[n]} in`] : [])
            .concat(st.shut[n] ? [' shutdown'] : [])
            .concat(['!']);
        }))
        .concat(Object.keys(st.acl).flatMap((name) => [`ip access-list extended ${name}`].concat(st.acl[name].map((r) => ' ' + r.txt), ['!'])))
        .concat(['line vty 0 4', ' login local', ' transport input ssh', '!', 'end']);
    } else {
      c = ['!', 'version 15.0', 'hostname SW1', '!']
        .concat(Object.keys(st.vlans).filter((v) => v !== '1').flatMap((v) => [`vlan ${v}`, ` name ${st.vlans[v]}`, '!']))
        .concat(SW_PORTS.flatMap((p) => [`interface ${p}`]
          .concat(st.vlanOf[p] !== 1 ? [` switchport access vlan ${st.vlanOf[p]}`] : [])
          .concat([' switchport mode access'])
          .concat(st.shut[p] ? [' shutdown'] : [])
          .concat(['!'])))
        .concat(['interface GigabitEthernet0/1', ' switchport mode trunk', '!', 'interface Vlan1', ' no ip address', ' shutdown', '!', 'end']);
    }
    return ['Building configuration...', '', `Current configuration : ${c.join('\n').length} bytes`].concat(c);
  }
  const ROUTE = [
    'Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP',
    '       O - OSPF, IA - OSPF inter area, * - candidate default',
    '',
    'Gateway of last resort is not set',
    '',
    '      10.0.0.0/8 is variably subnetted, 6 subnets, 2 masks',
    'C        10.0.10.0/24 is directly connected, GigabitEthernet0/0.10',
    'L        10.0.10.1/32 is directly connected, GigabitEthernet0/0.10',
    'C        10.0.20.0/24 is directly connected, GigabitEthernet0/0.20',
    'L        10.0.20.1/32 is directly connected, GigabitEthernet0/0.20',
    'C        10.0.99.0/24 is directly connected, GigabitEthernet0/1',
    'L        10.0.99.1/32 is directly connected, GigabitEthernet0/1'
  ];
  function iosPing(ok, dst) {
    return ['Type escape sequence to abort.', `Sending 5, 100-byte ICMP Echos to ${dst}, timeout is 2 seconds:`,
      ok ? '!!!!!' : '.....',
      ok ? 'Success rate is 100 percent (5/5), round-trip min/avg/max = 1/1/2 ms' : 'Success rate is 0 percent (0/5)'];
  }
  function pcPing(res, dst, ttl) {
    const line = res === 'ok' ? `Reply from ${dst}: bytes=32 time<1ms TTL=${ttl}`
      : res === 'unreach' ? `Reply from ${GW}: Destination host unreachable.` : 'Request timed out.';
    const got = res === 'ok' ? 4 : 0;
    const out = ['', `Pinging ${dst} with 32 bytes of data:`, '', line, line, line, line, '', `Ping statistics for ${dst}:`,
      `    Packets: Sent = 4, Received = ${got}, Lost = ${4 - got} (${(4 - got) * 25}% loss),`];
    if (got) out.push('Approximate round trip times in milli-seconds:', '    Minimum = 0ms, Maximum = 1ms, Average = 0ms');
    return out;
  }

  /* ------------------------------------------------------------ command parsing */
  const VOCAB = ['show', 'vlan', 'brief', 'ip', 'interface', 'access-lists', 'access-list', 'access-group', 'running-config', 'route',
    'configure', 'terminal', 'switchport', 'access', 'mode', 'no', 'shutdown', 'extended', 'end', 'exit', 'write', 'memory', 'ping',
    'connect', 'do', 'enable', 'permit', 'deny', 'tcp', 'udp', 'icmp', 'any', 'host', 'eq', 'www', 'in', 'out', 'remark', 'copy',
    'startup-config', 'ipconfig', 'curl', 'help', 'quit', 'trunk', 'description', 'name', 'http', 'version'];
  const ALIAS = { sh: 'show', int: 'interface', br: 'brief', run: 'running-config', conf: 'configure', en: 'enable', sw: 'switchport', acc: 'access' };
  function words(raw) {
    const toks = raw.trim().split(/\s+/).filter(Boolean);
    return toks.map((tok, k) => {
      const t = tok.toLowerCase();
      if (t === 't' && toks[k - 1] && /^conf/i.test(toks[k - 1])) return 'terminal';
      if (ALIAS[t]) return ALIAS[t];
      if (VOCAB.includes(t)) return t;
      if (!/^[a-z][a-z-]+$/.test(t)) return /[_]/.test(tok) ? tok : t;   // ACL names keep their case
      const m = VOCAB.filter((v) => v.startsWith(t));
      return m.length === 1 ? m[0] : tok;
    });
  }
  function ifName(s) {
    const m = s.toLowerCase().replace(/\s+/g, '').match(/^(f|fa|fas|fast|fastethernet|g|gi|gig|giga|gigabitethernet|vl|vlan)(\d+(?:\/\d+)?(?:\.\d+)?)$/);
    if (!m) return null;
    return (m[1][0] === 'f' ? 'FastEthernet' : m[1][0] === 'g' ? 'GigabitEthernet' : 'Vlan') + m[2];
  }
  const IFS = { r1: R1_IFS.map((x) => x[0]), sw1: SW_PORTS.concat(['GigabitEthernet0/1', 'Vlan1']) };

  /* ------------------------------------------------------------ the panel */
  const HOST = { r1: 'R1', sw1: 'SW1', pc1: 'PC1' };
  const store = {
    get: () => { try { return +localStorage.getItem('fixnet-solved') || 0; } catch (e) { return 0; } },
    set: (v) => { try { localStorage.setItem('fixnet-solved', String(v)); } catch (e) { /* private mode: count stays in memory */ } }
  };
  /* two drawings of the same network: wide for the desktop column, tall for phones.
     node: [id, label, x, y, sub-label, sub-label position] */
  const LAYOUTS = {
    wide: {
      cls: 'fx-wide', vb: '0 0 440 150',
      nodes: [['pc1', 'PC1', 36, 36, '10.0.20.11', 'up'], ['pc2', 'PC2', 36, 114, '10.0.10.11', 'down'], ['sw1', 'SW1', 150, 75, 'VLAN 10, 20', 'down'],
        ['r1', 'R1', 270, 75, '.1 on each', 'down'], ['srv', 'WEB', 396, 75, '10.0.99.10', 'down']],
      labels: [[96, 44, 'Fa0/1'], [96, 116, 'Fa0/2'], [210, 67, 'trunk'], [333, 67, 'Gi0/1']]
    },
    tall: {
      cls: 'fx-tall', vb: '0 0 280 310',
      nodes: [['pc1', 'PC1', 60, 40, '10.0.20.11', 'up'], ['pc2', 'PC2', 200, 40, '10.0.10.11', 'up'], ['sw1', 'SW1', 130, 122, 'VLAN 10, 20', 'right'],
        ['r1', 'R1', 130, 204, '.1 on each', 'right'], ['srv', 'WEB', 130, 284, '10.0.99.10', 'right']],
      labels: [[60, 98, 'Fa0/1'], [180, 98, 'Fa0/2'], [140, 168, 'trunk'], [140, 249, 'Gi0/1']]
    }
  };
  const PATH = ['pc1', 'sw1', 'r1', 'srv'];
  const LINKS = [['pc1', 'sw1'], ['pc2', 'sw1'], ['sw1', 'r1'], ['r1', 'srv']];
  function drawing(L) {
    const at = Object.fromEntries(L.nodes.map((n) => [n[0], n]));
    return `<svg class="fx-dg ${L.cls}" viewBox="${L.vb}" aria-hidden="true"><g class="fx-links">` +
      LINKS.map(([a, b]) => `<line class="fx-l${PATH.includes(a) && PATH.includes(b) ? ' fx-path' : ''}" x1="${at[a][2]}" y1="${at[a][3]}" x2="${at[b][2]}" y2="${at[b][3]}"/>`).join('') +
      L.labels.map(([x, y, t]) => `<text x="${x}" y="${y}" text-anchor="${L.cls === 'fx-tall' ? 'start' : 'middle'}">${t}</text>`).join('') +
      '</g>' +
      L.nodes.map(([id, label, x, y, sub, pos]) => {
        const sx = pos === 'right' ? 70 : 32, sy = pos === 'up' ? -7 : pos === 'down' ? 46 : 20;
        return `<g class="fx-n${PATH.includes(id) ? ' fx-path' : ''}" transform="translate(${x - 32} ${y - 15})">` +
          `<rect width="64" height="30" rx="6"/><text x="32" y="20" text-anchor="middle">${label}</text>` +
          `<text class="fx-sub" x="${sx}" y="${sy}" text-anchor="${pos === 'right' ? 'start' : 'middle'}">${sub}</text></g>`;
      }).join('') + '</svg>';
  }
  const DIAGRAM = drawing(LAYOUTS.wide) + drawing(LAYOUTS.tall);

  let api, st, scen, dev, ctx, hintN, done, last = -1;

  function start(a) {
    api = a;
    const host = api.host;
    host.innerHTML =
      '<div class="fx-head mono"><span class="fx-badge">simulated network</span>' +
      '<span class="fx-solved" aria-live="polite"></span></div>' +
      '<h3 class="fx-title">Fix my network</h3>' +
      '<p class="fx-ticket"></p>' +
      DIAGRAM +
      '<p class="fx-status mono" aria-live="polite"></p>' +
      '<div class="fx-devs mono" role="group" aria-label="Connect to a device">' +
      '<span>connect:</span>' + Object.keys(HOST).map((d) => `<button type="button" data-dev="${d}" aria-pressed="false">${HOST[d]}</button>`).join('') +
      '</div>' +
      '<div class="fx-acts">' +
      '<button type="button" class="btn btn-ghost fx-hint-btn"></button>' +
      '<button type="button" class="btn btn-ghost fx-new">New fault</button>' +
      '<button type="button" class="btn btn-link fx-exit">Exit</button>' +
      '</div>' +
      '<p class="fx-hint" aria-live="polite"></p>' +
      '<div class="fx-done" hidden><details><summary>How I\'d troubleshoot this</summary><ol class="fx-debrief"></ol></details></div>' +
      '<p class="fx-note mono">A JavaScript simulation of a few IOS commands, not real equipment. Type ? for the commands.</p>';
    host.hidden = false;
    host.parentElement.classList.add('fx-on');
    host.querySelectorAll('[data-dev]').forEach((b) => b.addEventListener('click', () => { connect(b.dataset.dev, true); api.focus(); }));
    host.querySelector('.fx-hint-btn').addEventListener('click', hint);
    host.querySelector('.fx-new').addEventListener('click', () => { newFault(); api.focus(); });
    host.querySelector('.fx-exit').addEventListener('click', exit);
    paintSolved();
    newFault();
    api.focus();
    return { run, commands };
  }

  function newFault() {
    let k;
    do { k = Math.floor(Math.random() * SCENARIOS.length); } while (k === last && SCENARIOS.length > 1);
    last = k;
    scen = SCENARIOS[k];
    st = base();
    scen.breakIt(st);
    hintN = 0; done = false;
    const h = api.host;
    const ticket = 'INC' + String(Math.floor(1000 + Math.random() * 9000));
    h.querySelector('.fx-ticket').innerHTML = `<b class="mono">${ticket}</b> ${scen.ticket.replace(/&/g, '&amp;').replace(/</g, '&lt;')}`;
    h.querySelector('.fx-hint').textContent = '';
    h.querySelector('.fx-done').hidden = true;
    h.querySelector('.fx-done details').open = false;
    h.querySelector('.fx-debrief').innerHTML = scen.debrief.map((d) => `<li>${d.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</li>`).join('');
    h.querySelectorAll('.fx-dg').forEach((d) => d.classList.remove('ok'));
    paintHint(); paintStatus();
    api.print(`*** ${ticket}: new simulated fault. ${scen.ticket}`, 'dim');
    api.print('Devices: R1, SW1, PC1. Type ? for commands, connect <device> to move, quit to leave.', 'dim');
    connect('r1', false);
  }

  function connect(d, echo) {
    dev = d; ctx = { mode: 'exec' };
    api.host.querySelectorAll('[data-dev]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dev === d)));
    api.setPrompt(prompt());
    if (echo) api.print(`[connected to ${HOST[d]}]`, 'dim');
  }
  function prompt() {
    if (dev === 'pc1') return 'C:\\>';
    const m = { exec: '#', config: '(config)#', if: '(config-if)#', nacl: '(config-ext-nacl)#' }[ctx.mode];
    return HOST[dev] + m;
  }
  function paintHint() {
    api.host.querySelector('.fx-hint-btn').textContent = hintN < 3 ? `Hint ${hintN + 1}/3` : 'No more hints';
    api.host.querySelector('.fx-hint-btn').disabled = hintN >= 3;
  }
  function hint() {
    if (hintN >= 3) return;
    api.host.querySelector('.fx-hint').textContent = `Hint ${hintN + 1}: ${scen.hints[hintN]}`;
    hintN++;
    paintHint();
  }
  function paintSolved() {
    const n = store.get();
    api.host.querySelector('.fx-solved').textContent = `solved: ${n}`;
  }
  function paintStatus() {
    const ok = solved(st);
    api.host.querySelector('.fx-status').innerHTML = ok
      ? '<b class="up">up</b> PC1 → http://10.0.99.10 loads'
      : '<b class="down">down</b> PC1 → http://10.0.99.10 fails';
  }
  function checkSolved() {
    paintStatus();
    if (done || !solved(st)) return;
    done = true;
    const n = store.get() + 1;
    store.set(n); paintSolved();
    api.host.querySelectorAll('.fx-dg').forEach((d) => d.classList.add('ok'));
    api.host.querySelector('.fx-done').hidden = false;
    api.print('%TICKET-5-RESOLVED: PC1 can reach http://10.0.99.10. Fault cleared.', 'in');
    api.print('Nice. "New fault" for another one, or open "How I\'d troubleshoot this" next to the diagram.', 'dim');
    api.track('challenge-solved');
    api.blink();
  }
  function exit() {
    api.host.hidden = true;
    api.host.innerHTML = '';
    api.host.parentElement.classList.remove('fx-on');
    api.exit();
  }
  function commands() {
    if (dev === 'pc1') return ['ipconfig', 'ping ', 'curl http://10.0.99.10', 'connect r1', 'connect sw1', 'quit'];
    if (ctx.mode === 'exec') return ['show vlan brief', 'show ip interface brief', 'show access-lists', 'show running-config', 'show ip route', 'ping ', 'configure terminal', 'write memory', 'connect pc1', 'connect sw1', 'connect r1', 'quit'];
    if (ctx.mode === 'config') return ['interface ', 'ip access-list extended ', 'end', 'exit'];
    if (ctx.mode === 'if') return ['switchport access vlan ', 'switchport mode access', 'shutdown', 'no shutdown', 'ip access-group ', 'no ip access-group ', 'end', 'exit'];
    return ['no ', 'permit ', 'deny ', 'end', 'exit'];
  }

  /* ------------------------------------------------------------ run one line */
  function run(raw) {
    const line = String(raw);
    api.print(prompt() + line, 'in');
    api.blink();
    const out = exec(line);
    out.forEach((x) => (typeof x === 'string' ? api.print(x, 'pre') : api.print(x.t, x.c === 'err' ? 'err pre' : x.c)));
    api.setPrompt(prompt());
    checkSolved();
  }
  const bad = (raw, tok) => {
    const at = Math.max(0, tok ? raw.indexOf(tok) : 0);
    return [{ t: ' '.repeat(prompt().length + at) + '^', c: 'err' }, { t: '% Invalid input detected at \'^\' marker.', c: 'err' }, ''];
  };
  const notModelled = [{ t: '% That command isn\'t modelled in this simulation. Type ? for the ones that are.', c: 'err' }];

  function exec(raw) {
    const w = words(raw);
    const cmd = w.join(' ');
    if (!w.length) return [];
    if (cmd === 'quit' || cmd === 'exit challenge') { setTimeout(exit, 0); return [{ t: 'Leaving the simulated network.', c: 'dim' }]; }
    if (w[0] === 'help' || cmd === '?') return helpText();
    if (w[0] === 'connect' || w[0] === 'telnet' || w[0] === 'ssh') {
      const d = (w[1] || '').toLowerCase().replace(/^pc$/, 'pc1').replace(/^sw$/, 'sw1').replace(/^r$/, 'r1');
      if (!HOST[d]) return [{ t: `% Unknown device "${w[1] || ''}". Devices: r1, sw1, pc1.`, c: 'err' }];
      connect(d, false);
      return [{ t: `[connected to ${HOST[d]}]`, c: 'dim' }];
    }
    if (dev === 'pc1') return pcCmd(raw, w);
    if (w[0] === 'do' && ctx.mode !== 'exec') return execCmd(raw, w.slice(1));
    if (ctx.mode === 'exec') return execCmd(raw, w);
    return configCmd(raw, w);
  }

  function helpText() {
    if (dev === 'pc1') return ['ipconfig                           show this PC\'s address, mask and gateway',
      'ipconfig <ip> <mask> <gateway>     set them', 'ping <ip>', 'curl http://10.0.99.10              load the web page',
      'connect r1 | sw1                   move to another device', 'quit                               leave the simulation'];
    if (ctx.mode === 'exec') return ['show vlan brief', 'show ip interface brief', 'show access-lists', 'show running-config', 'show ip route',
      'ping <ip>', 'configure terminal', 'write memory', 'connect r1 | sw1 | pc1', 'quit',
      { t: 'Abbreviations work: sh ip int br, conf t, int fa0/1.', c: 'dim' }];
    if (ctx.mode === 'config') return ['interface <name>', 'ip access-list extended <name>', 'no ip access-list extended <name>', 'do <exec command>', 'exit | end'];
    if (ctx.mode === 'if') return ['switchport access vlan <id>', 'switchport mode access', 'shutdown | no shutdown', 'ip access-group <acl> in', 'no ip access-group <acl> in', 'exit | end'];
    return ['<seq> permit|deny <protocol> <source> <destination> [eq <port>]', 'no <seq>', 'no permit|deny ...', 'exit | end'];
  }

  function execCmd(raw, w) {
    const cmd = w.join(' ');
    if (w[0] === 'enable') return [];
    if (w[0] === 'show') {
      const what = w.slice(1).join(' ');
      if (!what) return [{ t: '% Incomplete command.', c: 'err' }];
      if (what === 'vlan brief' || what === 'vlan') return dev === 'sw1' ? showVlanBrief(st) : bad(raw, w[1]);
      if (what === 'ip interface brief') return showIpBrief(st, dev);
      if (what === 'access-lists' || what === 'access-list' || what === 'ip access-lists') return dev === 'r1' ? showAcl(st) : [];
      if (what === 'running-config') return showRun(st, dev);
      if (what === 'ip route') return dev === 'r1' ? ROUTE : [{ t: '% IP routing is not enabled on this switch.', c: 'err' }];
      if (what === 'version' || what.startsWith('interfaces') || what.startsWith('cdp') || what.startsWith('mac')) return notModelled;
      return bad(raw, w[1]);
    }
    if (w[0] === 'ping') {
      const ip = w[1];
      if (!ip) return [{ t: '% Incomplete command.', c: 'err' }];
      if (!isIp(ip)) return [{ t: '% Unrecognized host or address, or protocol not running.', c: 'err' }];
      if (dev === 'sw1') return [{ t: '% Unrecognized host or address, or protocol not running.', c: 'err' }, { t: '(SW1 has no IP address in this lab; ping from R1 or PC1.)', c: 'dim' }];
      return iosPing(fromR1(st, ip), ip);
    }
    if (cmd === 'configure terminal' || cmd === 'configure') {
      ctx = { mode: 'config' };
      return ['Enter configuration commands, one per line.  End with CNTL/Z.'];
    }
    if (cmd === 'write memory' || cmd === 'write' || cmd === 'copy running-config startup-config') return ['Building configuration...', '[OK]'];
    if (cmd === 'exit' || cmd === 'end') return [{ t: '(type quit to leave the simulation, or connect <device>)', c: 'dim' }];
    return bad(raw, w[0]);
  }

  function configCmd(raw, w) {
    const cmd = w.join(' ');
    if (cmd === 'end') { ctx = { mode: 'exec' }; return [`%SYS-5-CONFIG_I: Configured from console by console`]; }
    if (cmd === 'exit') { ctx = ctx.mode === 'config' ? { mode: 'exec' } : { mode: 'config' }; return []; }

    if (ctx.mode === 'config') {
      if (w[0] === 'interface') {
        const name = ifName(w.slice(1).join(''));
        if (!name || !IFS[dev].includes(name)) return bad(raw, w[1] || w[0]);
        ctx = { mode: 'if', name };
        return [];
      }
      if (w[0] === 'ip' && w[1] === 'access-list' && w[2] === 'extended' && w[3]) {
        if (dev !== 'r1') return notModelled;
        const name = w[3];
        if (!st.acl[name]) st.acl[name] = [];
        ctx = { mode: 'nacl', name };
        return [];
      }
      if (w[0] === 'no' && w[1] === 'ip' && w[2] === 'access-list' && w[3] === 'extended' && w[4]) {
        if (dev !== 'r1' || !st.acl[w[4]]) return [];
        delete st.acl[w[4]];
        return [];
      }
      if (w[0] === 'vlan' || w[0] === 'hostname' || w[0] === 'router' || w[0] === 'ip') return notModelled;
      return bad(raw, w[0]);
    }

    if (ctx.mode === 'if') {
      const n = ctx.name;
      if (cmd === 'shutdown' || cmd === 'no shutdown') {
        const key = dev === 'sw1' && n === 'GigabitEthernet0/1' ? n + '@sw' : n;
        if (cmd === 'shutdown') st.shut[key] = true; else delete st.shut[key];
        const label = dev === 'sw1' ? n : n;
        return [cmd === 'shutdown'
          ? `%LINK-5-CHANGED: Interface ${label}, changed state to administratively down`
          : `%LINK-3-UPDOWN: Interface ${label}, changed state to up`];
      }
      if (w[0] === 'description') return [];
      if (dev === 'sw1' && w[0] === 'switchport') {
        if (!/^FastEthernet/.test(n)) return [{ t: '% Not an access port in this lab.', c: 'err' }];
        if (cmd === 'switchport mode access') return [];
        if (w[1] === 'access' && w[2] === 'vlan' && /^\d+$/.test(w[3] || '')) {
          const v = +w[3];
          if (v < 1 || v > 4094) return bad(raw, w[3]);
          const outp = [];
          if (!st.vlans[v]) { st.vlans[v] = 'VLAN' + String(v).padStart(4, '0'); outp.push('% Access VLAN does not exist. Creating vlan ' + v); }
          st.vlanOf[n] = v;
          return outp;
        }
        if (cmd === 'no switchport access vlan') { st.vlanOf[n] = 1; return []; }
        return bad(raw, w[1] || w[0]);
      }
      if (dev === 'r1' && w[0] === 'ip' && w[1] === 'access-group' && w[2]) {
        if (w[3] && w[3] !== 'in') return notModelled;
        st.aclOn[n] = w[2];
        return [];
      }
      if (dev === 'r1' && w[0] === 'no' && w[1] === 'ip' && w[2] === 'access-group') {
        delete st.aclOn[n];
        return [];
      }
      if (w[0] === 'ip' || w[0] === 'switchport' || w[0] === 'speed' || w[0] === 'duplex') return notModelled;
      return bad(raw, w[0]);
    }

    // ip access-list extended <name>
    const list = st.acl[ctx.name];
    if (w[0] === 'remark') return [];
    if (w[0] === 'no' && /^\d+$/.test(w[1] || '') && w.length === 2) {
      const k = list.findIndex((r) => r.seq === +w[1]);
      if (k >= 0) list.splice(k, 1);
      return [];
    }
    if (w[0] === 'no' && (w[1] === 'permit' || w[1] === 'deny')) {
      const t = w.slice(1).join(' ');
      const k = list.findIndex((r) => r.txt === t);
      if (k >= 0) list.splice(k, 1);
      return [];
    }
    let seq = null, rest = w;
    if (/^\d+$/.test(w[0])) { seq = +w[0]; rest = w.slice(1); }
    if (rest[0] === 'permit' || rest[0] === 'deny') {
      const t = rest.join(' ');
      if (!parseRule(t)) return bad(raw, rest[1] || rest[0]);
      if (seq == null) seq = (list.length ? list[list.length - 1].seq : 0) + 10;
      if (list.some((r) => r.seq === seq)) return [{ t: '% Duplicate sequence number', c: 'err' }];
      list.push({ seq, txt: t, hits: 0 });
      list.sort((a, b) => a.seq - b.seq);
      return [];
    }
    return bad(raw, w[0]);
  }

  function pcCmd(raw, w) {
    const pc = st.pc1;
    if (w[0] === 'ipconfig') {
      if (w.length === 1 || w[1] === '/all') {
        return ['', 'FastEthernet0 Connection:(default port)', '', '   Connection-specific DNS Suffix..: ',
          `   IPv4 Address....................: ${pc.ip}`, `   Subnet Mask.....................: ${pc.mask}`,
          `   Default Gateway.................: ${pc.gw}`, ''];
      }
      const [ip, mask, gw] = w.slice(1);
      if (!isIp(ip || '') || !isIp(mask || '') || (gw && !isIp(gw))) return [{ t: 'Usage: ipconfig <ip> <mask> [<gateway>]', c: 'err' }];
      st.pc1 = { ip, mask, gw: gw || pc.gw };
      return [];
    }
    if (w[0] === 'ping') {
      const ip = w[1];
      if (!ip || !isIp(ip)) return [{ t: 'Ping request could not find host. Please check the name and try again.', c: 'err' }];
      const res = fromPc(st, ip, 'icmp', null, true);
      return pcPing(res, ip, ip === SRV ? 63 : 255);   // replies come from R1 (IOS, 255) or the web server (Linux, 64 minus one hop)
    }
    if (w[0] === 'curl' || w[0] === 'http' || w[0] === 'wget') {
      const m = (w[1] || '').match(/^(?:https?:\/\/)?(\d{1,3}(?:\.\d{1,3}){3})\/?$/);
      if (!m) return [{ t: 'curl: (3) URL using bad/illegal format or missing URL', c: 'err' }];
      const ip = m[1];
      const res = fromPc(st, ip, 'tcp', 80, true);
      if (res === 'ok' && ip === SRV) return ['HTTP/1.1 200 OK', 'Server: lab-web', 'Content-Type: text/html', '', '<h1>Student intranet</h1>'];
      if (res === 'ok') return [{ t: `curl: (7) Failed to connect to ${ip} port 80 after 2 ms: Connection refused`, c: 'err' }];
      if (res === 'unreach') return [{ t: `curl: (7) Failed to connect to ${ip} port 80 after 3 ms: No route to host`, c: 'err' }];
      return [{ t: `curl: (28) Failed to connect to ${ip} port 80 after 21004 ms: Timed out`, c: 'err' }];
    }
    if (w[0] === 'exit') return [{ t: '(type quit to leave the simulation, or connect r1 | sw1)', c: 'dim' }];
    if (w[0] === 'show' || w[0] === 'configure' || w[0] === 'enable') return [{ t: 'Invalid Command.', c: 'err' }, { t: '(this is PC1: connect r1 or connect sw1 for IOS commands)', c: 'dim' }];
    return [{ t: 'Invalid Command.', c: 'err' }];
  }

  window.FixNet = { start };
})();
