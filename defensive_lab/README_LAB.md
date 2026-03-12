# Scrape Defense Lab — Cybersecurity Training

A hands-on lab environment for teaching students how to **detect, log, and block** web scraping attacks. All data is fake/synthetic — no real personal information is used.

## Architecture

```
┌──────────────────┐     ┌─────────────────────┐     ┌──────────────┐
│  Test Simulator  │────▶│  Flask Target Site   │────▶│  Detection   │
│  (student tool)  │     │  (fake business dir) │     │  Engine/Logs │
└──────────────────┘     └─────────────────────┘     └──────────────┘
```

## Components

| File | Purpose |
|------|---------|
| `target_app.py` | Fake business directory with honeypot traps |
| `detection_engine.py` | Middleware that detects & logs scraping patterns |
| `test_simulator.py` | Student tool to simulate scraping & see defenses trigger |
| `templates/` | HTML templates for the fake directory |
| `scrape_log.json` | Auto-generated detection log |

## Quick Start

```bash
cd defensive_lab
pip install -r requirements.txt
python target_app.py
```

Then in another terminal:
```bash
python test_simulator.py
```

## Lab Exercises

1. **Exercise 1**: Run the simulator and observe detection logs
2. **Exercise 2**: Modify rate limits in `target_app.py` and test thresholds
3. **Exercise 3**: Find the honeypot trap — what happens when a bot hits it?
4. **Exercise 4**: Review `scrape_log.json` and identify scraping indicators
5. **Exercise 5**: Add your own detection rule to `detection_engine.py`

## Important

- All "business" data is **100% fake/synthetic** — generated for training only
- This lab is for **defensive training** — learning to protect, not attack
- Never use these techniques against real websites without authorization
