# AQI Data Analytics Report

## 1. Title
**AQI Intelligence Dashboard with Machine Learning Forecasting for Delhi (2025-2026)**

## 2. Objective
The goal of this project is to transform cleaned Delhi air-quality data into an interactive analytics dashboard that explains current air conditions, shows historical patterns, highlights likely pollution sources, gives practical health guidance, and predicts short-term AQI trends using machine learning.

## 3. Dataset Used
This project uses two Delhi datasets stored in the `data` folder:

- Daily AQI dataset: daily pollution and weather summary values
- Hourly AQI dataset: half-hourly / hourly AQI and pollutant measurements

The dashboard also reads the generated ML forecast file:

- Forecast output: `data/ml_forecast.json`

## 4. Problem Statement
People usually see AQI values without understanding:

- what the number means,
- whether pollution is getting better or worse,
- what time of day is safer,
- what action they should take,
- and whether children, elderly people, or asthma-sensitive users need stronger precautions.

This project solves that problem with a data analytics dashboard and an ML-based forecasting layer.

## 5. System Architecture

### 5.1 High-level Components
- Frontend dashboard: `index.html`, `styles.css`, `app.js`
- Configuration file: `data/app_config.json`
- Data sources: daily and hourly Delhi CSV files
- ML training pipeline: `train_model.py`
- Forecast artifact: `data/ml_forecast.json`
- Local static server: Python HTTP server on port 8080

### 5.2 Architecture Flow
1. The browser loads the dashboard UI.
2. The app loads runtime configuration from `data/app_config.json`.
3. The app auto-loads the Delhi daily and hourly datasets.
4. The app parses and normalizes the data.
5. The UI renders AQI summary cards, charts, trend analysis, and health advisory panels.
6. The training script generates ML forecast output.
7. The dashboard consumes `data/ml_forecast.json` and shows forecast-based outlooks.

## 6. Workflow

### 6.1 Data Workflow
- Read CSV data.
- Clean date/time and numeric columns.
- Build daily and hourly analytics structures.
- Aggregate daily/monthly trends.
- Compute AQI category distribution and pollutant relationships.

### 6.2 Machine Learning Workflow
- Load daily AQI rows.
- Engineer calendar, pollutant, weather, lag, rolling, and seasonal features.
- Split data in time order into train and validation sets.
- Train two regressors:
  - Random Forest
  - Gradient Boosting
- Select the best model using validation MAE.
- Refit on the full dataset.
- Generate future AQI predictions.
- Blend model predictions with seasonal baselines to prevent flat forecasts.
- Export the forecast file as JSON.

## 7. Technical Architecture

### 7.1 Frontend
The dashboard is built as a static web application using vanilla HTML, CSS, and JavaScript. It uses D3 for CSV parsing and Plotly for charts.

### 7.2 Backend / Model Layer
The model layer is an offline Python training pipeline. It does not run inside the browser. Instead, it trains separately and writes a forecast artifact that the dashboard reads.

### 7.3 Configuration Layer
The application is configuration-driven through `data/app_config.json`, which stores:

- dataset file paths,
- source chips shown in the UI,
- default health advisory mode,
- and risk profile thresholds.

## 8. Features Implemented

- Current AQI card
- AQI category and source explanation
- Monthly AQI pattern chart
- Daily trend chart
- Hourly AQI trend
- AQI category distribution chart
- Year-on-year same-day comparison
- Day vs night peak analysis
- Correlation heatmap
- Kid-friendly pollutant explanations
- ML forecast panel
- Health advisory mode for general, children, elderly, and asthma-sensitive users

## 9. ML Model Details

### 9.1 Input Features
The model uses:

- calendar features: month, day, day of week, day of year, week of year,
- seasonal sine/cosine encodings,
- pollutant measures: PM2.5, PM10, NO2, SO2, CO, O3,
- weather measures: temperature, humidity, wind speed,
- lagged AQI values,
- rolling AQI mean and standard deviation features.

### 9.2 Model Selection
Two models are compared:

- Random Forest Regressor
- Gradient Boosting Regressor

The best model is selected using validation MAE.

### 9.3 Forecast Post-processing
Recursive forecasts can become too flat. To improve realism, the model output is blended with seasonal and trend baselines so the future AQI line keeps variation.

## 10. Results

### 10.1 Trained Model Output
- Selected model: Random Forest
- Validation MAE: about 0.85
- Validation RMSE: about 1.06

### 10.2 Forecast Behavior
The generated forecast is not flat anymore. It produces varying daily and monthly AQI values rather than repeating the same number.

## 11. Screenshot Section
Add these screenshots to your final submission:

### Screenshot 1: Dashboard Home
Capture the full dashboard showing the hero section and summary cards.

### Screenshot 2: Health Advisory Mode
Capture the dashboard after selecting Children, Elderly, or Asthma-sensitive mode.

### Screenshot 3: Forecast Panel
Capture the ML forecast chart and daily outlook cards.

### Screenshot 4: Historical Analysis
Capture the monthly trend chart, hourly trend chart, and same-day comparison chart.

### Screenshot 5: Data Table and Heatmap
Capture the recent data table and pollutant heatmap.

## 12. Suggested Captions for Screenshots
- Figure 1: AQI dashboard overview with current AQI and advisory cards.
- Figure 2: Sensitive-group health advisory mode with stricter guidance.
- Figure 3: Machine learning-based AQI forecast outlook.
- Figure 4: Historical AQI trends and time-of-day analysis.
- Figure 5: Recent records table and pollutant relationship heatmap.

## 13. Conclusion
This project demonstrates how air-quality data can be turned into a useful decision-support dashboard. It combines historical analytics, hourly trend analysis, practical health guidance, and a machine-learning forecast pipeline to help users understand when pollution is worse and what they should do next.

## 14. How to Run
1. Start the local server:
   - `python3 -m http.server 8080 --directory /Users/snehajuyal/AQI`
2. Train the model when needed:
   - `.venv/bin/python train_model.py`
3. Open the dashboard:
   - `http://localhost:8080/index.html`
