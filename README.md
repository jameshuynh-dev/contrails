# Contrails: AI growth vs. cyber threats

Did cyber threats grow faster as AI took off? This project compares four threat measures against AI research growth from 2015 to 2025, analyzes them in MATLAB, and shows the result as an animated "jet contrail" chart.

## AI incident timeline

`public/incidents.json` lists documented cyberattacks and turning points where AI did real work, from the 2019 voice-clone CEO fraud to 2026 AI-assisted mass intrusions, grouped into five escalation levels. Each entry links its source. Add new incidents to that file; the timeline and the chart's axis markers update automatically.

## What it measures

| Series | Source | File |
|---|---|---|
| AI research volume | arXiv computer science articles per year | `data/arxiv_cs.csv` |
| CVEs published | NVD records per year | `data/cve_published.csv` |
| Exploited vulnerabilities | CISA KEV catalog, grouped by CVE year | `data/kev_by_cve_year.csv` |
| Cybercrime complaints and losses | FBI IC3 annual reports | `data/ic3.csv` |

## Analysis (MATLAB)

`matlab/analyze_threats.m` runs three tests for each threat series:

1. **Raw correlation** with AI growth (`corrcoef`)
2. **Year-over-year correlation** on log differences, which removes the shared time trend
3. **Trend break**: fits exponential growth to 2015 to 2022 (`polyfit` on log values), projects it forward and measures how far 2023+ came in above or below it

It writes `public/results.json` for the website and saves PNG charts to `matlab/figures/`.

```matlab
cd matlab
analyze_threats
```

`scripts/preview-results.js` is a JavaScript mirror of the same math, used only to produce the first `results.json` before MATLAB was run.

## Run the site

```bash
npm start   # http://localhost:3000
```

No dependencies. Deployed on Railway: every push to `main` redeploys.

## Adding data

Fill in or extend any CSV in `data/`, rerun `analyze_threats.m`, and push. The site rebuilds its chart, cards and findings from `results.json`.

## Caveats

- About 10 yearly data points per series: results are signals, not proof. Correlation is not causation.
- CVE counts are inflated since 2024 by new CVE numbering authorities (for example the Linux kernel).
- Recent KEV years are undercounted, since exploited CVEs are added over time.
- IC3 data is self-reported, in nominal dollars.
- arXiv CS volume is a rough stand-in for AI growth.
