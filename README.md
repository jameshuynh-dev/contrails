# Contrails: how AI is changing cyberattacks

A cybersecurity research project for CMSC 4083 (Cybersecurity) at the University of Central Oklahoma, Fall 2026.

**Live site:** https://contrails-production.up.railway.app

## Research questions

1. How has the role of AI in real cyberattacks changed since generative AI became public in late 2022?
2. Do public threat statistics (vulnerabilities, exploited vulnerabilities, reported cybercrime) show a matching rise?

## What's in it

### 1. AI incident timeline

`public/incidents.json` lists documented cyberattacks and turning points where AI did real work, from a 2019 voice-clone CEO fraud to AI-assisted mass intrusions in 2026. Each entry records how AI was used, the impact and a source, and is grouped into five escalation levels:

| Level | Name | What AI did |
|---|---|---|
| 0 | Novelty | Rare, one-off deepfake tricks |
| 1 | Writing assistant | Criminal chatbots write phishing and BEC emails |
| 2 | Deception at scale | Deepfakes steal millions; nation-states experiment with LLMs |
| 3 | AI inside the attack | Malware calls LLMs live; AI agents execute intrusions |
| 4 | Low-skill, high-scale | One operator with AI tools breaches hundreds of targets |

### 2. Threat statistics, 2015 to 2025

| Series | Source | File |
|---|---|---|
| AI research volume | arXiv computer science articles per year | `data/arxiv_cs.csv` |
| CVEs published | NVD records per year | `data/cve_published.csv` |
| Exploited vulnerabilities | CISA KEV catalog, grouped by CVE year | `data/kev_by_cve_year.csv` |
| Cybercrime complaints and losses | FBI IC3 annual reports | `data/ic3.csv` |

For each threat series, `scripts/analyze.js` compares it with AI growth three ways: a raw correlation, a correlation of year-over-year changes (which removes the shared upward trend), and a comparison of 2023 onward against the 2015 to 2022 trend.

## Findings so far

- AI's role in attacks has clearly escalated: from writing phishing emails (2023), to deepfake fraud worth millions (2024), to AI agents carrying out intrusions with little human involvement (2025 to 2026).
- The yearly totals have mostly not broken above trend. The exception is disclosed vulnerabilities (CVEs), which also rose for unrelated reasons such as new CVE numbering authorities.
- Takeaway: AI is changing how attacks are carried out faster than yearly public statistics can show.

## Limitations

- About 10 yearly data points per series, so the statistics are signals, not proof. Correlation is not causation.
- Recent KEV years are undercounted, since exploited CVEs are added over time.
- IC3 data is self-reported and in nominal dollars.
- arXiv CS volume is only a rough stand-in for AI growth. 2016 and 2024 counts still need to be added.
- The incident list is a curated sample of well-documented public cases, not a complete count.

## Run it

```bash
npm run analyze   # recompute public/results.json after editing data/
npm start         # http://localhost:3000
```

Deployed on Railway; every push to `main` redeploys.
