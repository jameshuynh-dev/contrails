// Contrails: each data series flies across the chart like a jet leaving a contrail.
(() => {
  const COLORS = { ai: '#eaf6ff', cve: '#ffb454', kev: '#ff6b6b', ic3_count: '#c792ea', ic3_loss: '#7be0b0' };
  const X0 = 2015, X1 = 2025, BASE_YEAR = 2017, CHATGPT = 2022.9;
  const FLIGHT_MS = 6500, STAGGER_MS = 380;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  const tip = document.getElementById('tip');
  let W = 0, H = 0, DPR = 1, pad = { l: 64, r: 28, t: 28, b: 42 };
  let incidentMarks = [];
  fetch('incidents.json').then(r => r.json()).then(d => {
    incidentMarks = d.incidents.filter(i => i.kind !== 'milestone').map(i => { const [y, m] = i.date.split('-').map(Number); return { x: y + (m - .5) / 12, sev: i.severity, title: i.title }; });
  }).catch(() => {});
  let lines = [], yMin = 50, yMax = 1000, start = performance.now(), puffs = [], stars = [], clouds = [];

  // ---------- data ----------
  fetch('results.json').then(r => r.json()).then(init).catch(err => {
    document.getElementById('meta').textContent = 'could not load results.json';
    console.error(err);
  });

  function init(res) {
    document.getElementById('meta').textContent =
      `GENERATED ${res.generated_at} · ${res.generated_by.startsWith('MATLAB') ? 'MATLAB' : 'PREVIEW'}`;
    const mk = (key, name, years, values, extra = {}) => {
      const pts = years.map((y, i) => [y, values[i]]).filter(([y, v]) => y >= X0 && y <= X1 && v > 0);
      const base = values[years.indexOf(BASE_YEAR)];
      return { key, name, color: COLORS[key] || '#fff', on: true, base,
               pts: pts.map(([y, v]) => ({ year: y, value: v, idx: v / base * 100 })), ...extra };
    };
    lines = [mk('ai', 'AI research (arXiv CS)', res.ai.years, res.ai.values, { unit: 'papers', isAI: true })];
    res.series.forEach(s => lines.push(mk(s.key, s.name, s.years, s.values, {
      unit: s.unit, stats: s,
      proj: s.proj_years.map((y, i) => ({ year: y, idx: s.proj_values[i] / s.values[s.years.indexOf(BASE_YEAR)] * 100 })),
    })));
    const all = lines.flatMap(l => l.pts.map(p => p.idx)).concat(lines.flatMap(l => (l.proj || []).map(p => p.idx)));
    yMin = Math.min(...all) * 0.8; yMax = Math.max(...all) * 1.25;
    buildToggles(); buildCards(res); buildFindings(res); buildSources(res);
    resize(); seedSky(); replay();
    requestAnimationFrame(frame);
  }

  // ---------- geometry ----------
  const sx = y => pad.l + (y - X0) / (X1 - X0) * (W - pad.l - pad.r);
  const sy = v => pad.t + (1 - (Math.log(v) - Math.log(yMin)) / (Math.log(yMax) - Math.log(yMin))) * (H - pad.t - pad.b);

  // Smooth path through the data points (Catmull-Rom), sampled densely, so the jets fly curves, not zigzags
  function smoothPath(pts) {
    const P = pts.map(p => [sx(p.year), sy(p.idx)]);
    if (P.length < 2) return P;
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || P[i + 1];
      for (let t = 0; t < 1; t += 1 / 24) {
        const t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
      }
    }
    out.push(P[P.length - 1]);
    return out;
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    pad.l = W < 600 ? 44 : 64;
    lines.forEach(l => { l.path = smoothPath(l.pts); l.projPath = l.proj ? smoothPath(l.proj) : null; });
  }
  addEventListener('resize', () => { resize(); seedSky(); });

  function seedSky() {
    stars = Array.from({ length: Math.round(W * H / 5000) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.1 + .2, p: Math.random() * 6.28 }));
    clouds = Array.from({ length: 6 }, (_, i) => ({ x: Math.random() * W, y: H * (.15 + .7 * Math.random()), s: 120 + Math.random() * 220, v: 6 + i * 3 }));
  }

  // ---------- drawing ----------
  function drawSky(t) {
    stars.forEach(s => { ctx.globalAlpha = .25 + .35 * Math.sin(t / 900 + s.p) ** 2; ctx.fillStyle = '#cfe6ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.28); ctx.fill(); });
    ctx.globalAlpha = 1;
    clouds.forEach(c => {
      c.x -= c.v / 60; if (c.x < -c.s) c.x = W + c.s;
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.s);
      g.addColorStop(0, 'rgba(120,160,220,0.05)'); g.addColorStop(1, 'rgba(120,160,220,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c.x, c.y, c.s, c.s * .35, 0, 0, 6.28); ctx.fill();
    });
  }

  function drawGrid(sweepYear) {
    ctx.lineWidth = 1;
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let v = 25; v <= yMax; v *= 2) {
      if (v < yMin) continue;
      const y = sy(v);
      ctx.strokeStyle = v === 100 ? 'rgba(127,212,255,.28)' : 'rgba(127,170,230,.09)';
      ctx.setLineDash(v === 100 ? [] : [2, 6]);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
      ctx.fillStyle = '#6f82a3'; ctx.fillText(v >= 1000 ? (v / 1000) + 'k' : v, pad.l - 10, y);
    }
    ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let yr = X0; yr <= X1; yr++) {
      const x = sx(yr);
      ctx.strokeStyle = 'rgba(127,170,230,.07)';
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, H - pad.b); ctx.stroke();
      ctx.fillStyle = yr <= sweepYear ? '#9fb3d1' : '#3f5070';
      if (W > 600 || yr % 2 === 1) ctx.fillText(yr, x, H - pad.b + 12);
    }
    // incident diamonds on the x-axis
    incidentMarks.filter(m => m.x <= X1 + .5).forEach(m => {
      const x = sx(m.x), y = H - pad.b, r = 3 + m.sev * 1.3, on = sweepYear >= m.x;
      ctx.fillStyle = on ? (m.sev === 3 ? '#ff5d5d' : m.sev === 2 ? '#ff9f43' : '#ffd166') : 'rgba(255,255,255,.15)';
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
    });
    // ChatGPT marker
    const cx = sx(CHATGPT), passed = sweepYear >= CHATGPT;
    ctx.strokeStyle = passed ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.15)';
    ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.moveTo(cx, pad.t); ctx.lineTo(cx, H - pad.b); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = passed ? '#fff' : '#56688a'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillText('CHATGPT · NOV 2022', cx - 8, pad.t + 4);
    // radar sweep line
    if (sweepYear < X1 + .5) {
      const x = sx(Math.min(sweepYear, X1 + .4));
      const g = ctx.createLinearGradient(x - 90, 0, x, 0);
      g.addColorStop(0, 'rgba(127,212,255,0)'); g.addColorStop(1, 'rgba(127,212,255,.10)');
      ctx.fillStyle = g; ctx.fillRect(x - 90, pad.t, 90, H - pad.t - pad.b);
    }
  }

  function headAt(path, xHead) {
    let i = path.findIndex(p => p[0] >= xHead);
    if (i === -1) return { i: path.length - 1, p: path[path.length - 1], done: true };
    if (i === 0) return { i: 0, p: path[0], done: false };
    const a = path[i - 1], b = path[i], f = (xHead - a[0]) / (b[0] - a[0] || 1);
    return { i, p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], done: false };
  }

  function drawJet(x, y, ang, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = alpha;
    ctx.shadowColor = color; ctx.shadowBlur = 16; ctx.fillStyle = '#ffffff';
    ctx.beginPath();                       // generic delta-wing silhouette
    ctx.moveTo(13, 0); ctx.lineTo(2, -2); ctx.lineTo(-4, -10); ctx.lineTo(-7, -10); ctx.lineTo(-4, -2.2);
    ctx.lineTo(-9, -2); ctx.lineTo(-12, -5.5); ctx.lineTo(-13.5, -5.5); ctx.lineTo(-12, 0);
    ctx.lineTo(-13.5, 5.5); ctx.lineTo(-12, 5.5); ctx.lineTo(-9, 2); ctx.lineTo(-4, 2.2);
    ctx.lineTo(-7, 10); ctx.lineTo(-4, 10); ctx.lineTo(2, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(-13, 0, 2.2, 0, 6.28); ctx.fill(); // afterburner
    ctx.restore();
  }

  function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, W, H);
    drawSky(now);
    const sweep = X0 + Math.min(1.08, t / FLIGHT_MS) * (X1 - X0 + .6);
    drawGrid(reduceMotion ? 9999 : sweep);

    lines.forEach((l, li) => {
      if (!l.on || !l.path || l.path.length < 2) return;
      const lt = reduceMotion ? 1e9 : t - li * STAGGER_MS;
      const prog = Math.max(0, lt / FLIGHT_MS);
      const xHead = sx(X0) + prog * (sx(X1) - sx(X0)) * 1.0;
      const firstX = l.path[0][0];
      if (xHead < firstX) return;
      const h = headAt(l.path, xHead);

      // pre-ChatGPT trend projection, revealed as the jet passes 2022
      if (l.projPath && xHead > sx(2022)) {
        const ph = headAt(l.projPath, xHead);
        ctx.strokeStyle = l.color; ctx.globalAlpha = .45; ctx.setLineDash([3, 6]); ctx.lineWidth = 1.4;
        ctx.beginPath(); l.projPath.slice(0, ph.i).forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
        if (!ph.done) ctx.lineTo(ph.p[0], ph.p[1]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      }

      // settled line
      ctx.strokeStyle = l.color; ctx.lineWidth = l.isAI ? 2.4 : 1.8; ctx.globalAlpha = .85;
      ctx.beginPath();
      l.path.slice(0, h.i).forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.lineTo(h.p[0], h.p[1]); ctx.stroke(); ctx.globalAlpha = 1;

      // hot contrail just behind the jet
      if (!h.done) {
        const tail = l.path.slice(Math.max(0, h.i - 40), h.i).concat([h.p]);
        for (let k = 1; k < tail.length; k++) {
          const f = k / tail.length;
          ctx.strokeStyle = l.color; ctx.globalAlpha = f * .9; ctx.lineWidth = 1 + f * 4;
          ctx.shadowColor = l.color; ctx.shadowBlur = 12 * f;
          ctx.beginPath(); ctx.moveTo(tail[k - 1][0], tail[k - 1][1]); ctx.lineTo(tail[k][0], tail[k][1]); ctx.stroke();
        }
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
        const prev = l.path[Math.max(0, h.i - 3)];
        const ang = Math.atan2(h.p[1] - prev[1], h.p[0] - prev[0]);
        if (Math.random() < .7) puffs.push({ x: h.p[0] - Math.cos(ang) * 12, y: h.p[1] - Math.sin(ang) * 12, r: 1.5, a: .5, c: l.color });
        drawJet(h.p[0], h.p[1], ang, l.color, 1);
        l.lastAng = ang; l.flyOff = 0;
      } else {
        // fly off past the last data point, then fade out
        l.flyOff = (l.flyOff || 0) + 1.6;
        const end = l.path[l.path.length - 1], a = l.lastAng ?? 0;
        const fx = end[0] + Math.cos(a) * l.flyOff * 3, fy = end[1] + Math.sin(a) * l.flyOff * 3;
        const alpha = Math.max(0, 1 - l.flyOff / 40);
        if (alpha > 0) {
          ctx.strokeStyle = l.color; ctx.globalAlpha = alpha * .6; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(end[0], end[1]); ctx.lineTo(fx, fy); ctx.stroke(); ctx.globalAlpha = 1;
          drawJet(fx, fy, a, l.color, alpha);
        }
        // end-of-line marker
        ctx.fillStyle = l.color; ctx.beginPath(); ctx.arc(end[0], end[1], 3.2, 0, 6.28); ctx.fill();
      }
      // data points the jet has passed
      ctx.fillStyle = l.color;
      l.pts.forEach(p => { const x = sx(p.year); if (x <= xHead) { ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(x, sy(p.idx), 2.2, 0, 6.28); ctx.fill(); } });
      ctx.globalAlpha = 1;
    });

    // contrail puffs drift and fade
    puffs = puffs.filter(p => (p.a -= .012) > 0);
    puffs.forEach(p => { p.r += .35; ctx.globalAlpha = p.a * .35; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); });
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  function replay() { start = performance.now(); puffs = []; lines.forEach(l => { l.flyOff = 0; }); }
  document.getElementById('replay').addEventListener('click', replay);

  // ---------- hover tooltip ----------
  const fmt = (v, unit) => unit === 'USD'
    ? '$' + (v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : (v / 1e6).toFixed(0) + 'M')
    : Math.round(v).toLocaleString() + ' ' + unit;
  canvas.addEventListener('mousemove', e => {
    const r = canvas.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 18;
    lines.forEach(l => l.on && l.pts.forEach(p => {
      const d = Math.hypot(sx(p.year) - mx, sy(p.idx) - my);
      if (d < bd) { bd = d; best = { l, p }; }
    }));
    if (!best) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.style.left = sx(best.p.year) + 'px'; tip.style.top = sy(best.p.idx) + 'px';
    tip.innerHTML = `<b style="color:${best.l.color}">${best.l.name}</b>${best.p.year} · ${fmt(best.p.value, best.l.unit)} · index ${Math.round(best.p.idx)}`;
  });
  canvas.addEventListener('mouseleave', () => { tip.hidden = true; });

  // ---------- page sections ----------
  function buildToggles() {
    const box = document.getElementById('toggles');
    lines.forEach(l => {
      const b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.setAttribute('aria-pressed', 'true');
      b.innerHTML = `<i style="background:${l.color};box-shadow:0 0 8px ${l.color}"></i>${l.name}`;
      b.onclick = () => { l.on = !l.on; b.setAttribute('aria-pressed', l.on); };
      box.appendChild(b);
    });
  }

  const sign = v => (v >= 0 ? '+' : '') + v.toFixed(0) + '%';
  const r2 = v => v === null || Number.isNaN(v) ? 'n/a' : v.toFixed(2);

  function buildCards(res) {
    const box = document.getElementById('cards');
    res.series.forEach(s => {
      const c = document.createElement('div');
      c.className = 'card'; c.style.setProperty('--c', COLORS[s.key]);
      c.innerHTML = `<h3>${s.name}</h3>
        <div class="big ${s.excess_post_pct > 0 ? 'up' : 'down'}">${sign(s.excess_post_pct)} <small>vs pre-2023 trend</small></div>
        <div class="row"><span>Raw correlation with AI</span><b>r = ${r2(s.r_raw)} (n=${s.n_raw})</b></div>
        <div class="row"><span>Year-over-year correlation</span><b>r = ${r2(s.r_diff)} (n=${s.n_diff})</b></div>
        <div class="row"><span>Growth per year, before → after</span><b>${s.cagr_pre.toFixed(1)}% → ${s.cagr_post.toFixed(1)}%</b></div>`;
      box.appendChild(c);
    });
  }

  function buildFindings(res) {
    const S = res.series, up = S.filter(s => s.excess_post_pct > 10), flat = S.filter(s => s.excess_post_pct <= 10);
    const avgRaw = S.reduce((a, s) => a + s.r_raw, 0) / S.length;
    const diffs = S.filter(s => s.r_diff !== null);
    const avgDiff = diffs.reduce((a, s) => a + s.r_diff, 0) / diffs.length;
    const list = arr => arr.map(s => `<b>${s.name.toLowerCase()}</b> (${sign(s.excess_post_pct)})`).join(', ');
    const el = document.getElementById('findings');
    el.innerHTML = `
      <p><b>The raw numbers look damning.</b> Every threat measure correlates with AI research growth (average r = ${avgRaw.toFixed(2)}). But that mostly reflects the fact that everything on this chart grew over the decade.</p>
      <p><b>Once the shared trend is removed, the link weakens.</b> Comparing year-over-year changes, the average correlation falls to r = ${avgDiff.toFixed(2)}, and some series flip negative. Faster AI years were not reliably faster threat years.</p>
      <p><b>After ChatGPT:</b> ${up.length ? list(up) + ' came in well above the 2015 to 2022 trend' : 'no measure broke clearly above its trend'}${flat.length ? `, while ${list(flat)} landed at or below it` : ''}.
      The clearest acceleration is in vulnerability disclosures, not in confirmed exploitation or reported crime.</p>
      <p><b>Bottom line:</b> two things are true at once. AI's <i>role</i> in attacks has clearly escalated: from writing phishing emails in 2023, to deepfakes stealing $25M in 2024, to AI agents carrying out intrusions themselves in 2025 and 2026 (see the timeline). But the <i>totals</i> in this yearly data have not broken sharply above trend, except for disclosed vulnerabilities. AI is changing how attacks are done faster than it is changing how many are counted, and yearly public data may simply be too slow and coarse to catch it yet</p>`;
  }

  function buildSources() {
    const src = [
      ['NVD CVE records published per year (Safeguard summary of the NVD API)', 'https://www.safeguard.sh/resources/blog/nvd-cve-publication-volume-2016-to-2026'],
      ['CISA Known Exploited Vulnerabilities catalog', 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog'],
      ['FBI IC3 Internet Crime Reports (2015 to 2025)', 'https://www.ic3.gov/AnnualReport'],
      ['arXiv computer science article counts by year', 'https://arxiv.org/year/cs/2025'],
    ];
    document.getElementById('sources').innerHTML = src.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`).join('');
  }
})();
