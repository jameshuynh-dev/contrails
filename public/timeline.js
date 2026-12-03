// Incident timeline: a jet flies the track and lights up each incident as it passes.
(() => {
  const SEV = { 0: ['Milestone', '#ffffff'], 1: ['Notable', '#ffd166'], 2: ['High', '#ff9f43'], 3: ['Critical', '#ff5d5d'] };
  const PHASE_COLORS = ['#2a3b5c', '#3b6ea8', '#7fd4ff', '#ff9f43', '#ff5d5d'];
  const T0 = 2019, T1 = 2027;
  const toYear = d => { const [y, m] = d.split('-').map(Number); return y + (m - 0.5) / 12; };
  // Piecewise scale: the quiet years before ChatGPT get 22% of the width, the busy years after get the rest
  const KNEE = 2022.85, KNEE_PCT = 22;
  const pct = d => {
    const y = typeof d === 'number' ? d : toYear(d);
    return y <= KNEE ? (y - T0) / (KNEE - T0) * KNEE_PCT : KNEE_PCT + (y - KNEE) / (T1 - KNEE) * (100 - KNEE_PCT);
  };
  const LANES = ['up1', 'down1', 'up2', 'down2'];
  const fmtDate = d => new Date(d + '-15').toLocaleString('en-US', { month: 'short', year: 'numeric' });

  fetch('incidents.json').then(r => r.json()).then(build).catch(e => console.error(e));

  function build(data) {
    // phase bar, widths proportional to time
    const phases = document.getElementById('phases');
    data.phases.forEach(p => {
      const w = pct(p.end) - pct(p.start);
      const el = document.createElement('div');
      el.className = 'phase'; el.style.flex = w; el.style.borderTop = `3px solid ${PHASE_COLORS[p.id]}`;
      el.innerHTML = `<div class="lvl">LEVEL ${p.id}</div><b style="color:${PHASE_COLORS[p.id]}">${p.name}</b><span>${p.ai_role}</span>`;
      phases.appendChild(el);
    });

    const track = document.getElementById('track');
    for (let y = T0; y <= T1 - 1; y++) {
      const t = document.createElement('div');
      t.className = 'track-year'; t.style.left = pct(y + 0.0001) + '%'; t.textContent = y;
      track.appendChild(t);
    }

    const list = document.getElementById('incidents');
    const markers = [];
    data.incidents.forEach((inc, i) => {
      const [label, color] = SEV[inc.severity];
      const left = pct(inc.date);
      const m = document.createElement('button');
      m.type = 'button'; m.className = `marker s${inc.severity}`; m.style.left = left + '%';
      m.setAttribute('aria-label', `${fmtDate(inc.date)}: ${inc.title}`);
      const lab = document.createElement('div');
      const lane = LANES[i % 4];
      lab.className = `mlabel ${lane}`; lab.style.left = left + '%';
      if (left < 8) lab.style.transform = 'translateX(-12%)';
      if (left > 92) lab.style.transform = 'translateX(-88%)';
      const stem = document.createElement('div');
      stem.className = `stem ${lane}`; stem.style.left = left + '%';
      track.appendChild(stem);
      lab.innerHTML = `<small>${fmtDate(inc.date)}</small>${inc.title}`;
      track.append(m, lab);

      const card = document.createElement('article');
      card.className = 'inc'; card.id = 'inc-' + i; card.style.setProperty('--c', color);
      card.innerHTML = `<div class="inc-top"><span>${fmtDate(inc.date)}</span><span class="badge">${label}</span></div>
        <h3>${inc.title}</h3><p class="where">${inc.where}</p>
        <dl><dt>How AI was used</dt><dd>${inc.ai_role}</dd><dt>Impact</dt><dd>${inc.impact}</dd></dl>
        <a href="${inc.url}" target="_blank" rel="noopener">Source: ${inc.source} ↗</a>`;
      list.appendChild(card);

      m.onclick = () => {
        document.querySelectorAll('.inc.active,.marker.active').forEach(e => e.classList.remove('active'));
        card.classList.add('active'); m.classList.add('active');
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      markers.push({ left, m, lab, stem });
    });

    // fly the jet across once the timeline scrolls into view
    const jet = document.getElementById('trackJet');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fly = () => {
      if (reduce) { markers.forEach(k => { k.m.classList.add('lit'); k.lab.classList.add('lit'); k.stem.classList.add('lit'); }); return; }
      const DUR = 5200, start = performance.now();
      jet.style.opacity = 1;
      const step = now => {
        const p = Math.min(1, (now - start) / DUR), x = p * 100;
        jet.style.left = x + '%';
        markers.forEach(k => { if (k.left <= x) { k.m.classList.add('lit'); k.lab.classList.add('lit'); k.stem.classList.add('lit'); } });
        if (p < 1) requestAnimationFrame(step); else jet.style.opacity = 0;
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fly(); } }, { threshold: .35 });
    io.observe(track);
  }
})();
