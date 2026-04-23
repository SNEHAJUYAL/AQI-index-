# AQI Intelligence Dashboard

This folder contains a static AQI dashboard.

## Data files expected

- `data/delhi_aqi_daily_2025_2026.csv`
- `data/delhi_aqi_hourly_2025_2026.csv`

These files are already included in the `data` folder and auto-load by default.
Manual upload controls are disabled by default in `data/app_config.json`.

## How to open

- Best option: run a local static server from this folder, then open `index.html` in the browser.
- If auto-load fails, verify paths in `data/app_config.json`.

## Train ML model

1. Install Python dependencies:
	- `.venv/bin/python -m pip install -r requirements.txt`
2. Train and export forecast output:
	- `.venv/bin/python train_model.py`
3. This creates:
	- `data/ml_forecast.json`

If VS Code Run button shows `/bin/sh: python: command not found`, run the two commands above in Terminal.

When `data/ml_forecast.json` exists, the dashboard automatically uses ML outputs for:

- Near-term forecast chart
- Daily outlook cards
- Load status badge (`+ ML forecast`)

## What the dashboard shows

- Current AQI summary
- Main pollution source estimate
- What to do now / next step guidance
- Stronger advisory modes for children, elderly, and asthma-sensitive users
- Monthly and daily trend charts
- 24-hour AQI trend from hourly data
- Category distribution and same-day year comparison
- Day vs night pollution peaks
- AQI reasons, heatmap, and kid-friendly pollutant explanations
