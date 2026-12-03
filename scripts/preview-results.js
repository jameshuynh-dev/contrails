// Mirror of matlab/analyze_threats.m, so the site has numbers before MATLAB is run.
// Running the MATLAB script overwrites public/results.json with its own output.
//   node scripts/preview-results.js
const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data');
const CUTOFF = 2022;

function readCsv(file) {
  const [head, ...rows] = fs.readFileSync(path.join(dataDir, file), 'utf8').trim().split(/\r?\n/);
  const cols = head.split(',');
  return rows.map(r => {
    const v = r.split(',');
    return Object.fromEntries(cols.map((c, i) => [c, v[i] === '' || v[i] === undefined ? NaN : Number(v[i])]));
  });
}
const pearson = (x, y) => {
  const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxy / Math.sqrt(sxx * syy);
};
const linfit = (x, y) => {
  const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
  const m = sxy / sxx; return [m, my - m * mx];
};

const ai = readCsv('arxiv_cs.csv').filter(r => !isNaN(r.CSArticles));
const aiMap = new Map(ai.map(r => [r.Year, r.CSArticles]));
const pick = (rows, col) => ({ years: rows.map(r => r.Year), values: rows.map(r => r[col]) });

const defs = [
  ['cve', 'CVEs published', 'vulnerabilities', pick(readCsv('cve_published.csv'), 'CVEsPublished'), 'NVD (via Safeguard yearly counts)'],
  ['kev', 'Exploited CVEs (CISA KEV)', 'vulnerabilities', pick(readCsv('kev_by_cve_year.csv'), 'ExploitedCVEs'), 'CISA Known Exploited Vulnerabilities catalog, by CVE year'],
  ['ic3_count', 'Cybercrime complaints', 'complaints', pick(readCsv('ic3.csv'), 'Complaints'), 'FBI IC3 Internet Crime Reports'],
  ['ic3_loss', 'Cybercrime losses', 'USD', pick(readCsv('ic3.csv'), 'LossesUSD'), 'FBI IC3 Internet Crime Reports'],
];

const series = defs.map(([key, name, unit, { years, values }, source]) => {
  const common = years.filter(y => aiMap.has(y));
  const x = common.map(y => aiMap.get(y)), y = common.map(c => values[years.indexOf(c)]);
  const rRaw = pearson(x, y);
  const dx = [], dy = [];
  for (let i = 1; i < common.length; i++) if (common[i] - common[i - 1] === 1) {
    dx.push(Math.log(x[i]) - Math.log(x[i - 1])); dy.push(Math.log(y[i]) - Math.log(y[i - 1]));
  }
  const rDiff = dx.length >= 3 ? pearson(dx, dy) : null;

  const pre = years.map((yr, i) => [yr, values[i]]).filter(([yr]) => yr >= 2015 && yr <= CUTOFF);
  const [m, b] = linfit(pre.map(p => p[0]), pre.map(p => Math.log(p[1])));
  const proj = yr => Math.exp(m * yr + b);
  const maxY = Math.max(...years);
  const projYears = []; for (let yr = CUTOFF; yr <= maxY; yr++) projYears.push(yr);
  const post = years.map((yr, i) => [yr, values[i]]).filter(([yr]) => yr > CUTOFF);
  const excess = post.reduce((s, [yr, v]) => s + (v / proj(yr) - 1), 0) / post.length * 100;
  const y0 = Math.min(...pre.map(p => p[0])), v = yr => values[years.indexOf(yr)];
  const cagrPre = ((v(CUTOFF) / v(y0)) ** (1 / (CUTOFF - y0)) - 1) * 100;
  const cagrPost = ((v(maxY) / v(CUTOFF)) ** (1 / (maxY - CUTOFF)) - 1) * 100;
  console.log(name.padEnd(28), 'r_raw', rRaw.toFixed(2), 'r_diff', rDiff?.toFixed(2), 'CAGR', cagrPre.toFixed(1), '->', cagrPost.toFixed(1), 'excess', excess.toFixed(1));
  return { key, name, unit, source, years, values, r_raw: rRaw, n_raw: common.length, r_diff: rDiff, n_diff: dx.length,
    cagr_pre: cagrPre, cagr_post: cagrPost, excess_post_pct: excess, proj_years: projYears, proj_values: projYears.map(proj) };
});

const out = {
  generated_by: 'preview-results.js (JavaScript mirror; run matlab/analyze_threats.m to regenerate)',
  generated_at: new Date().toISOString().slice(0, 10),
  cutoff_year: CUTOFF,
  ai: { name: 'AI research (arXiv CS papers)', source: 'arXiv yearly CS article counts', years: ai.map(r => r.Year), values: ai.map(r => r.CSArticles) },
  series,
};
fs.writeFileSync(path.join(__dirname, '..', 'public', 'results.json'), JSON.stringify(out, null, 2));
console.log('wrote public/results.json');
