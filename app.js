const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const DATA = {
  daily: [],
  hourly: [],
  monthly: [],
  mlForecast: null,
  config: null,
  current: null,
  sensitivityMode: "general",
  viewMode: "monthly"
};

const DEFAULT_CONFIG = {
  sourceChips: [
    "Daily AQI Dataset",
    "Hourly AQI Dataset",
    "Historical analysis mode",
    "Current + forecast insights"
  ],
  defaultSensitivityMode: "general",
  manualUploadEnabled: false,
  csvSources: [
    {
      daily: "data/delhi_aqi_daily_2025_2026.csv",
      hourly: "data/delhi_aqi_hourly_2025_2026.csv",
      ml: "data/ml_forecast.json"
    }
  ],
  riskProfiles: {
    general: { label: "General", aqiShift: 0, pm25Warn: 35, o3Warn: 90, no2Warn: 40 },
    children: { label: "Children", aqiShift: 25, pm25Warn: 20, o3Warn: 70, no2Warn: 25 },
    elderly: { label: "Elderly", aqiShift: 20, pm25Warn: 25, o3Warn: 75, no2Warn: 30 },
    asthma: { label: "Asthma-sensitive", aqiShift: 35, pm25Warn: 15, o3Warn: 60, no2Warn: 20 }
  }
};

const els = {
  loadStatus: document.getElementById("loadStatus"),
  sourceRow: document.getElementById("sourceRow"),
  riskRow: document.getElementById("riskRow"),
  currentAqi: document.getElementById("currentAqi"),
  aqiLabel: document.getElementById("aqiLabel"),
  currentCategory: document.getElementById("currentCategory"),
  mainSource: document.getElementById("mainSource"),
  actionNow: document.getElementById("actionNow"),
  nextStep: document.getElementById("nextStep"),
  seasonClue: document.getElementById("seasonClue"),
  healthAdvice: document.getElementById("healthAdvice"),
  weatherInfluence: document.getElementById("weatherInfluence"),
  monthInsight: document.getElementById("monthInsight"),
  forecastText: document.getElementById("forecastText"),
  pollutantInfo: document.getElementById("pollutantInfo"),
  dataTable: document.getElementById("dataTable"),
  trendChart: document.getElementById("trendChart"),
  forecastChart: document.getElementById("forecastChart"),
  hourlyTrendChart: document.getElementById("hourlyTrendChart"),
  hourlySummary: document.getElementById("hourlySummary"),
  heatmapChart: document.getElementById("heatmapChart"),
  categoryChart: document.getElementById("categoryChart"),
  yoyChart: document.getElementById("yoyChart"),
  yoySummary: document.getElementById("yoySummary"),
  dayPeak: document.getElementById("dayPeak"),
  dayLow: document.getElementById("dayLow"),
  nightPeak: document.getElementById("nightPeak"),
  nightLow: document.getElementById("nightLow"),
  dailyOutlook: document.getElementById("dailyOutlook"),
  riskSummary: document.getElementById("riskSummary")
};

function getConfig() {
  return DATA.config || DEFAULT_CONFIG;
}

function getRiskProfiles() {
  return getConfig().riskProfiles || DEFAULT_CONFIG.riskProfiles;
}

function isManualUploadEnabled() {
  return getConfig().manualUploadEnabled !== false;
}

function applyUploadMode() {
  const dailyInput = document.getElementById("dailyFile");
  const hourlyInput = document.getElementById("hourlyFile");
  const retryBtn = document.getElementById("retryLoad");

  if (!dailyInput || !hourlyInput || !retryBtn) return;

  const enabled = isManualUploadEnabled();
  const dailyLabel = dailyInput.closest("label");
  const hourlyLabel = hourlyInput.closest("label");

  if (dailyLabel) dailyLabel.style.display = enabled ? "inline-flex" : "none";
  if (hourlyLabel) hourlyLabel.style.display = enabled ? "inline-flex" : "none";
  retryBtn.textContent = enabled ? "Retry auto-load" : "Reload data";
}

function renderSourceChips() {
  if (!els.sourceRow) return;
  const chips = getConfig().sourceChips || [];
  els.sourceRow.innerHTML = chips.map((label) => `<span class="source-chip">${label}</span>`).join("");
}

function renderRiskControls() {
  if (!els.riskRow) return;
  const profiles = getRiskProfiles();
  const keys = Object.keys(profiles);
  if (!keys.length) return;

  if (!profiles[DATA.sensitivityMode]) {
    DATA.sensitivityMode = keys[0];
  }

  els.riskRow.innerHTML = keys.map((key) => {
    const label = profiles[key]?.label || key;
    const activeClass = key === DATA.sensitivityMode ? " active" : "";
    return `<button class="chip risk-chip${activeClass}" data-risk="${key}" type="button">${label}</button>`;
  }).join("");
}

function mergeConfig(custom) {
  return {
    ...DEFAULT_CONFIG,
    ...custom,
    sourceChips: Array.isArray(custom?.sourceChips) && custom.sourceChips.length
      ? custom.sourceChips
      : DEFAULT_CONFIG.sourceChips,
    csvSources: Array.isArray(custom?.csvSources) && custom.csvSources.length
      ? custom.csvSources
      : DEFAULT_CONFIG.csvSources,
    riskProfiles: {
      ...DEFAULT_CONFIG.riskProfiles,
      ...(custom?.riskProfiles || {})
    }
  };
}

async function loadAppConfig() {
  const paths = ["data/app_config.json", "app_config.json"];

  for (const path of paths) {
    try {
      const loaded = await d3.json(path);
      if (loaded && typeof loaded === "object") {
        DATA.config = mergeConfig(loaded);
        DATA.sensitivityMode = DATA.config.defaultSensitivityMode || "general";
        return;
      }
    } catch (error) {
      // Try next config path.
    }
  }

  DATA.config = DEFAULT_CONFIG;
  DATA.sensitivityMode = DEFAULT_CONFIG.defaultSensitivityMode;
}

function safeNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function mapDailyRow(row) {
  const date = parseDate(row.date);
  return {
    date,
    year: safeNumber(row.year || date?.getFullYear?.()),
    month: safeNumber(row.month || (date ? date.getMonth() + 1 : 0)),
    day: safeNumber(row.day || date?.getDate?.()),
    aqi: safeNumber(row.aqi_mean),
    aqiMax: safeNumber(row.aqi_max),
    aqiMin: safeNumber(row.aqi_min),
    pm25: safeNumber(row.pm25_mean),
    pm10: safeNumber(row.pm10_mean),
    no2: safeNumber(row.no2_mean),
    so2: safeNumber(row.so2_mean),
    co: safeNumber(row.co_mean),
    o3: safeNumber(row.o3_mean),
    temp: safeNumber(row.temp_mean),
    humidity: safeNumber(row.humidity_mean),
    wind: safeNumber(row.wind_speed_mean),
    season: row.season || "Unknown"
  };
}

function mapHourlyRow(row) {
  const datetime = parseDate(row.datetime);
  const date = parseDate(row.date);
  return {
    datetime,
    date,
    year: safeNumber(row.year || datetime?.getFullYear?.()),
    month: safeNumber(row.month || (datetime ? datetime.getMonth() + 1 : 0)),
    day: safeNumber(row.day || datetime?.getDate?.()),
    hour: safeNumber(row.hour || datetime?.getHours?.()),
    minute: safeNumber(row.minute),
    aqi: safeNumber(row.aqi_us),
    category: row.aqi_category || "Unknown",
    pm25: safeNumber(row.pm25_ugm3),
    pm10: safeNumber(row.pm10_ugm3),
    no2: safeNumber(row.no2_ppb),
    so2: safeNumber(row.so2_ppb),
    co: safeNumber(row.co_ppb),
    o3: safeNumber(row.o3_ppb),
    wind: safeNumber(row.wind_speed_kmh),
    temp: safeNumber(row.temperature_c),
    humidity: safeNumber(row.humidity_pct),
    season: row.season || "Unknown"
  };
}

function pollutionSource(datum) {
  if (!datum) return "--";
  if (datum.pm25 / Math.max(datum.pm10, 1) > 0.6) return "Combustion (vehicles, stubble burning)";
  if (datum.pm10 > 220) return "Dust (construction and road dust)";
  if (datum.no2 > 35) return "Traffic-heavy emissions";
  if (datum.so2 > 15) return "Industrial or fuel sulfur source";
  return "Mixed sources";
}

function explainAQI(month) {
  if (month >= 10 || month <= 1) return "Winter inversion and weaker winds trap pollutants near ground level.";
  if (month >= 3 && month <= 5) return "Pre-monsoon dust and heat raise PM levels across the city.";
  if (month >= 6 && month <= 8) return "Rain and stronger mixing generally reduce AQI.";
  return "Transition season with moderate and variable AQI drivers.";
}

function profileFromMode(mode) {
  const profiles = getRiskProfiles();
  return profiles[mode] || profiles[getConfig().defaultSensitivityMode] || DEFAULT_CONFIG.riskProfiles.general;
}

function effectiveRiskAqi(aqi, mode = "general", datum = null) {
  const profile = profileFromMode(mode);
  let score = aqi + profile.aqiShift;

  if (datum) {
    if (datum.pm25 > profile.pm25Warn) score += 12;
    if (datum.o3 > profile.o3Warn) score += 8;
    if (datum.no2 > profile.no2Warn) score += 8;
  }

  return score;
}

function precautions(aqi, mode = "general", datum = null) {
  const riskAqi = effectiveRiskAqi(aqi, mode, datum);
  if (riskAqi <= 50) return "Low risk for this profile. Normal outdoor activity is usually okay.";
  if (riskAqi <= 100) return "Use caution: keep outdoor sessions shorter and avoid roadside exercise.";
  if (riskAqi <= 150) return "Sensitive profile alert: reduce outdoor exertion and keep rescue meds nearby.";
  if (riskAqi <= 200) return "High risk for this profile: avoid prolonged outdoor exposure and use a mask.";
  if (riskAqi <= 300) return "Very high risk: stay indoors, run air filtration, and avoid outdoor activity.";
  return "Extreme risk: strict indoor protection and symptom monitoring are strongly advised.";
}

function actionNowText(aqi, mode = "general", datum = null) {
  const riskAqi = effectiveRiskAqi(aqi, mode, datum);
  if (riskAqi <= 50) return "Continue routine with basic awareness.";
  if (riskAqi <= 100) return "Choose low-traffic routes and reduce exertion.";
  if (riskAqi <= 150) return "Keep activity light, hydrate, and carry inhaler if needed.";
  if (riskAqi <= 200) return "Mask up, avoid rush-hour roads, and shorten outdoor time.";
  if (riskAqi <= 300) return "Stay indoors where possible and keep purifier running.";
  return "Avoid outdoor exposure now and prioritize protected indoor air.";
}

function nextStepText(aqi, mode = "general", datum = null) {
  const riskAqi = effectiveRiskAqi(aqi, mode, datum);
  if (riskAqi <= 100) return "Recheck AQI after 2-3 hours.";
  if (riskAqi <= 200) return "Plan essential outdoor tasks for cleaner hours only.";
  if (riskAqi <= 300) return "Set an indoor-first plan and watch for breathing symptoms.";
  return "Escalate to strict indoor precautions and monitor vulnerable family members.";
}

function riskSummaryText(mode, datum = null) {
  const profile = profileFromMode(mode);
  if (!datum) return `${profile.label} mode is active. Guidance is adjusted to stricter thresholds.`;
  const effective = Math.round(effectiveRiskAqi(datum.aqi, mode, datum));
  return `${profile.label} mode active. Effective risk score ${effective} (AQI ${Math.round(datum.aqi)} adjusted for sensitive thresholds).`;
}

function aqiClass(aqi) {
  if (aqi <= 50) return "aqi-good";
  if (aqi <= 100) return "aqi-moderate";
  if (aqi <= 200) return "aqi-unhealthy";
  return "aqi-severe";
}

function aqiCategory(aqi) {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

function showInfo(type) {
  const info = {
    pm25: "PM2.5 are tiny particles that can reach deep into your lungs and blood.",
    pm10: "PM10 are bigger dust particles from roads, construction, and dry surfaces.",
    no2: "NO2 mainly comes from traffic and fuel combustion.",
    so2: "SO2 can come from industrial fuel and sulfur-rich combustion.",
    o3: "Ground-level ozone forms when sunlight reacts with pollutants.",
    co: "CO forms when fuel burns incompletely, especially in heavy traffic."
  };
  els.pollutantInfo.textContent = info[type] || "Select a pollutant to view explanation.";
}

function deriveMonthlyFromDaily(dailyRows) {
  const grouped = new Map();
  dailyRows.forEach((row) => {
    if (!row.date) return;
    const key = `${row.year}-${row.month}`;
    const arr = grouped.get(key) || [];
    arr.push(row.aqi);
    grouped.set(key, arr);
  });

  return [...grouped.entries()].map(([key, values]) => {
    const [year, month] = key.split("-").map(Number);
    return {
      year,
      month,
      aqi: values.reduce((sum, value) => sum + value, 0) / values.length
    };
  }).sort((a, b) => a.year - b.year || a.month - b.month);
}

function buildMonthlySeries(year) {
  return MONTHS.map((label, index) => {
    const row = DATA.monthly.find((m) => m.year === year && m.month === index + 1);
    return [label, row ? row.aqi : null];
  });
}

function forecastNextMonths(monthlySeries) {
  const points = monthlySeries.map(([, value]) => value).filter((value) => Number.isFinite(value));
  if (points.length < 3) return [];
  const lastThree = points.slice(-3);
  const slope = (lastThree[2] - lastThree[0]) / 2;
  const start = points[points.length - 1];
  return [1, 2, 3].map((step) => ({
    label: `Next ${step}`,
    value: Math.max(0, Math.round(start + slope * step))
  }));
}

function latestYear() {
  if (!DATA.daily.length) return null;
  return Math.max(...DATA.daily.map((row) => row.year));
}

function latestHourlySlice() {
  if (!DATA.hourly.length) return [];
  const sorted = [...DATA.hourly].sort((a, b) => a.datetime - b.datetime);
  return sorted.slice(-48);
}

function formatDateLabel(dateValue) {
  if (!dateValue) return "--";
  return dateValue.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatTimeLabel(dateValue) {
  if (!dateValue) return "--";
  return dateValue.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function updateCurrent() {
  if (!DATA.current) return;
  const c = DATA.current;
  const mode = DATA.sensitivityMode;
  els.currentAqi.textContent = Math.round(c.aqi);
  els.currentAqi.className = `stat-value ${aqiClass(c.aqi)}`;
  els.aqiLabel.textContent = `${aqiCategory(c.aqi)} • PM2.5 ${c.pm25.toFixed(1)} • PM10 ${c.pm10.toFixed(1)}`;
  els.currentCategory.textContent = c.category || aqiCategory(c.aqi);
  els.mainSource.textContent = pollutionSource(c);
  els.actionNow.textContent = actionNowText(c.aqi, mode, c);
  els.nextStep.textContent = nextStepText(c.aqi, mode, c);
  els.seasonClue.textContent = explainAQI(c.month || 1);
  els.healthAdvice.textContent = precautions(c.aqi, mode, c);
  els.weatherInfluence.textContent = `Temp ${c.temp.toFixed(1)}°C, humidity ${c.humidity.toFixed(0)}%, wind ${c.wind.toFixed(1)} km/h`;
  if (els.riskSummary) {
    els.riskSummary.textContent = riskSummaryText(mode, c);
  }
}

function renderTrendChart() {
  if (!DATA.daily.length) return;

  if (DATA.viewMode === "monthly") {
    const years = [...new Set(DATA.monthly.map((m) => m.year))].sort((a, b) => a - b);
    const traces = years.map((year) => {
      const series = buildMonthlySeries(year);
      return {
        x: series.map(([month]) => month),
        y: series.map(([, value]) => value),
        mode: "lines+markers",
        name: String(year),
        marker: { size: 7 },
        line: { width: 3 }
      };
    });

    Plotly.newPlot(els.trendChart, traces, {
      margin: { l: 48, r: 20, t: 8, b: 45 },
      paper_bgcolor: "transparent",
      plot_bgcolor: "transparent",
      font: { color: "#dce7f3" },
      xaxis: { gridcolor: "rgba(255,255,255,0.06)" },
      yaxis: { title: "AQI", gridcolor: "rgba(255,255,255,0.06)" },
      legend: { orientation: "h", y: -0.2 }
    }, { displayModeBar: false, responsive: true });

    els.monthInsight.textContent = explainAQI(DATA.current?.month || 1);
  } else {
    const recent = [...DATA.daily].sort((a, b) => a.date - b.date).slice(-60);
    Plotly.newPlot(els.trendChart, [{
      x: recent.map((r) => r.date),
      y: recent.map((r) => r.aqi),
      mode: "lines+markers",
      name: "Daily AQI",
      line: { color: "#31d0aa", width: 3 },
      marker: { size: 6 }
    }], {
      margin: { l: 48, r: 20, t: 8, b: 45 },
      paper_bgcolor: "transparent",
      plot_bgcolor: "transparent",
      font: { color: "#dce7f3" },
      xaxis: { gridcolor: "rgba(255,255,255,0.06)" },
      yaxis: { title: "AQI", gridcolor: "rgba(255,255,255,0.06)" }
    }, { displayModeBar: false, responsive: true });

    els.monthInsight.textContent = "Daily AQI trend for the latest 60 days.";
  }
}

function renderForecastChart() {
  const mlMonthly = DATA.mlForecast?.monthly_forecast || [];
  if (mlMonthly.length) {
    Plotly.newPlot(els.forecastChart, [
      {
        x: mlMonthly.map((row) => row.label),
        y: mlMonthly.map((row) => row.predicted_aqi),
        mode: "lines+markers",
        name: "ML forecast",
        line: { color: "#ffb454", width: 3 },
        marker: { size: 8 }
      }
    ], {
      margin: { l: 48, r: 20, t: 8, b: 45 },
      paper_bgcolor: "transparent",
      plot_bgcolor: "transparent",
      font: { color: "#dce7f3" },
      xaxis: { gridcolor: "rgba(255,255,255,0.06)" },
      yaxis: { title: "AQI", gridcolor: "rgba(255,255,255,0.06)" }
    }, { displayModeBar: false, responsive: true });

    els.forecastText.textContent = `ML forecast (next 3 months): ${mlMonthly.map((m) => `${m.label} ${Math.round(m.predicted_aqi)}`).join(" • ")}.`;
    return;
  }

  const year = latestYear();
  if (!year) return;
  const monthlySeries = buildMonthlySeries(year);
  const forecast = forecastNextMonths(monthlySeries);
  if (!forecast.length) {
    Plotly.purge(els.forecastChart);
    els.forecastText.textContent = "Need at least 3 monthly points for forecast.";
    return;
  }

  const historical = monthlySeries.filter(([, value]) => Number.isFinite(value));
  const x = historical.map(([label]) => label).concat(forecast.map((f) => f.label));
  const yForecast = historical.map(() => null).concat(forecast.map((f) => f.value));

  Plotly.newPlot(els.forecastChart, [
    {
      x: historical.map(([label]) => label),
      y: historical.map(([, value]) => value),
      mode: "lines+markers",
      name: "Observed",
      line: { color: "#4cc9f0", width: 3 }
    },
    {
      x,
      y: yForecast,
      mode: "lines+markers",
      name: "Projected",
      line: { color: "#ffb454", width: 3, dash: "dot" }
    }
  ], {
    margin: { l: 48, r: 20, t: 8, b: 45 },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    font: { color: "#dce7f3" },
    xaxis: { gridcolor: "rgba(255,255,255,0.06)" },
    yaxis: { title: "AQI", gridcolor: "rgba(255,255,255,0.06)" },
    legend: { orientation: "h", y: -0.25 }
  }, { displayModeBar: false, responsive: true });

  els.forecastText.textContent = `Projected AQI checkpoints: ${forecast.map((f) => f.value).join(" → ")}.`;
}

function renderHourlyTrend() {
  const rows = latestHourlySlice();
  if (!rows.length) return;

  Plotly.newPlot(els.hourlyTrendChart, [{
    x: rows.map((r) => r.datetime),
    y: rows.map((r) => r.aqi),
    mode: "lines+markers",
    name: "Hourly AQI",
    line: { width: 3, color: "#ffb454" },
    marker: { size: 5 }
  }], {
    margin: { l: 48, r: 20, t: 8, b: 45 },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    font: { color: "#dce7f3" },
    xaxis: { gridcolor: "rgba(255,255,255,0.06)" },
    yaxis: { title: "AQI", gridcolor: "rgba(255,255,255,0.06)" }
  }, { displayModeBar: false, responsive: true });

  const highest = rows.reduce((best, row) => (row.aqi > best.aqi ? row : best), rows[0]);
  const lowest = rows.reduce((best, row) => (row.aqi < best.aqi ? row : best), rows[0]);
  els.hourlySummary.textContent = `Last 24h highest ${Math.round(highest.aqi)} at ${formatTimeLabel(highest.datetime)}, lowest ${Math.round(lowest.aqi)} at ${formatTimeLabel(lowest.datetime)}.`;
}

function renderDayNightStats() {
  const rows = latestHourlySlice();
  if (!rows.length) return;

  const dayRows = rows.filter((r) => r.hour >= 6 && r.hour < 18);
  const nightRows = rows.filter((r) => r.hour < 6 || r.hour >= 18);

  const dayPeak = dayRows.length ? dayRows.reduce((b, r) => (r.aqi > b.aqi ? r : b), dayRows[0]) : null;
  const dayLow = dayRows.length ? dayRows.reduce((b, r) => (r.aqi < b.aqi ? r : b), dayRows[0]) : null;
  const nightPeak = nightRows.length ? nightRows.reduce((b, r) => (r.aqi > b.aqi ? r : b), nightRows[0]) : null;
  const nightLow = nightRows.length ? nightRows.reduce((b, r) => (r.aqi < b.aqi ? r : b), nightRows[0]) : null;

  els.dayPeak.textContent = dayPeak ? `${Math.round(dayPeak.aqi)} at ${formatTimeLabel(dayPeak.datetime)}` : "--";
  els.dayLow.textContent = dayLow ? `${Math.round(dayLow.aqi)} at ${formatTimeLabel(dayLow.datetime)}` : "--";
  els.nightPeak.textContent = nightPeak ? `${Math.round(nightPeak.aqi)} at ${formatTimeLabel(nightPeak.datetime)}` : "--";
  els.nightLow.textContent = nightLow ? `${Math.round(nightLow.aqi)} at ${formatTimeLabel(nightLow.datetime)}` : "--";
}

function categoryFromDailyAqi(aqi) {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Poor";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Severe";
  return "Hazardous";
}

function renderCategoryChart() {
  if (!DATA.daily.length) return;
  const counts = { Good: 0, Moderate: 0, Poor: 0, Unhealthy: 0, Severe: 0, Hazardous: 0 };
  DATA.daily.forEach((row) => {
    const key = categoryFromDailyAqi(row.aqi);
    counts[key] += 1;
  });

  Plotly.newPlot(els.categoryChart, [{
    values: Object.values(counts),
    labels: Object.keys(counts),
    type: "pie",
    hole: 0.52,
    textinfo: "label+percent",
    marker: {
      colors: ["#8bffb5", "#ffd97a", "#ffb454", "#ff9c5e", "#ff7a7a", "#ff4e5f"]
    }
  }], {
    margin: { l: 0, r: 0, t: 0, b: 0 },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    font: { color: "#dce7f3", size: 11 }
  }, { displayModeBar: false, responsive: true });
}

function renderYoyChart() {
  if (!DATA.daily.length) return;
  const latest = DATA.daily[DATA.daily.length - 1];
  const targetMonth = latest.month;
  const targetDay = latest.day;
  const sameDay = DATA.daily.filter((row) => row.month === targetMonth && row.day === targetDay)
    .sort((a, b) => a.year - b.year);

  if (!sameDay.length) return;

  Plotly.newPlot(els.yoyChart, [{
    x: sameDay.map((row) => row.year),
    y: sameDay.map((row) => row.aqi),
    mode: "lines+markers",
    line: { width: 3, color: "#4cc9f0" },
    marker: { size: 8 }
  }], {
    margin: { l: 48, r: 20, t: 8, b: 45 },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    font: { color: "#dce7f3" },
    xaxis: { title: "Year", gridcolor: "rgba(255,255,255,0.06)" },
    yaxis: { title: "AQI", gridcolor: "rgba(255,255,255,0.06)" }
  }, { displayModeBar: false, responsive: true });

  const values = sameDay.map((row) => row.aqi);
  const best = Math.min(...values);
  const worst = Math.max(...values);
  els.yoySummary.textContent = `Same day comparison (${targetDay} ${MONTHS[targetMonth - 1]}): best ${Math.round(best)}, worst ${Math.round(worst)} across ${sameDay.length} year(s).`;
}

function renderDailyOutlook() {
  const mlDaily = DATA.mlForecast?.daily_forecast || [];
  if (mlDaily.length) {
    els.dailyOutlook.innerHTML = mlDaily.slice(0, 5).map((row) => `
      <article class="outlook-card">
        <p class="outlook-day">${formatDateLabel(parseDate(row.date))}</p>
        <p class="outlook-aqi ${aqiClass(row.predicted_aqi)}">${Math.round(row.predicted_aqi)} AQI</p>
        <p class="outlook-text">${row.category || aqiCategory(row.predicted_aqi)}</p>
        <p class="outlook-text">${precautions(row.predicted_aqi, DATA.sensitivityMode)}</p>
      </article>
    `).join("");
    return;
  }

  if (!DATA.daily.length) return;
  const nextCards = [...DATA.daily].sort((a, b) => b.date - a.date).slice(0, 5).reverse();
  els.dailyOutlook.innerHTML = nextCards.map((row) => {
    const text = precautions(row.aqi, DATA.sensitivityMode, row);
    return `
      <article class="outlook-card">
        <p class="outlook-day">${formatDateLabel(row.date)}</p>
        <p class="outlook-aqi ${aqiClass(row.aqi)}">${Math.round(row.aqi)} AQI</p>
        <p class="outlook-text">${aqiCategory(row.aqi)}</p>
        <p class="outlook-text">${text}</p>
      </article>
    `;
  }).join("");
}

function correlation(rows, leftKey, rightKey) {
  const xs = [];
  const ys = [];
  rows.forEach((row) => {
    const x = row[leftKey];
    const y = row[rightKey];
    if (Number.isFinite(x) && Number.isFinite(y)) {
      xs.push(x);
      ys.push(y);
    }
  });
  if (xs.length < 2) return 0;

  const mean = (arr) => arr.reduce((s, v) => s + v, 0) / arr.length;
  const xm = mean(xs);
  const ym = mean(ys);
  let num = 0;
  let xDen = 0;
  let yDen = 0;

  for (let i = 0; i < xs.length; i += 1) {
    const xd = xs[i] - xm;
    const yd = ys[i] - ym;
    num += xd * yd;
    xDen += xd * xd;
    yDen += yd * yd;
  }

  const den = Math.sqrt(xDen * yDen);
  return den === 0 ? 0 : num / den;
}

function renderHeatmap() {
  const baseRows = DATA.hourly.length ? DATA.hourly : DATA.daily;
  if (!baseRows.length) return;

  const fields = ["aqi", "pm25", "pm10", "no2", "so2", "co", "o3", "temp", "humidity", "wind"];
  const labels = ["AQI", "PM2.5", "PM10", "NO2", "SO2", "CO", "O3", "Temp", "Humidity", "Wind"];
  const matrix = fields.map((left) => fields.map((right) => correlation(baseRows, left, right)));

  Plotly.newPlot(els.heatmapChart, [{
    z: matrix,
    x: labels,
    y: labels,
    type: "heatmap",
    colorscale: [
      [0, "#10324d"],
      [0.45, "#4cc9f0"],
      [0.75, "#ffb454"],
      [1, "#ff7a7a"]
    ],
    hovertemplate: "%{y} vs %{x}: %{z:.2f}<extra></extra>"
  }], {
    margin: { l: 70, r: 20, t: 8, b: 60 },
    paper_bgcolor: "transparent",
    plot_bgcolor: "transparent",
    font: { color: "#dce7f3" },
    xaxis: { tickangle: -35, gridcolor: "rgba(255,255,255,0.06)" },
    yaxis: { gridcolor: "rgba(255,255,255,0.06)" }
  }, { displayModeBar: false, responsive: true });
}

function renderTable() {
  const rows = [...DATA.daily].sort((a, b) => b.date - a.date).slice(0, 10);
  els.dataTable.innerHTML = rows.map((row) => `
    <tr>
      <td>${formatDateLabel(row.date)}</td>
      <td class="${aqiClass(row.aqi)}">${Math.round(row.aqi)}</td>
      <td>${row.pm25.toFixed(1)}</td>
      <td>${row.pm10.toFixed(1)}</td>
      <td>${row.no2.toFixed(1)}</td>
      <td>${row.so2.toFixed(1)}</td>
      <td>${row.co.toFixed(1)}</td>
      <td>${row.o3.toFixed(1)}</td>
      <td>${pollutionSource(row)}</td>
    </tr>
  `).join("");
}

function computeCurrent() {
  if (DATA.hourly.length) {
    const latest = [...DATA.hourly].sort((a, b) => a.datetime - b.datetime).at(-1);
    if (latest) {
      DATA.current = {
        ...latest,
        wind: latest.wind,
        category: latest.category || aqiCategory(latest.aqi)
      };
      return;
    }
  }

  if (DATA.daily.length) {
    const latest = [...DATA.daily].sort((a, b) => a.date - b.date).at(-1);
    DATA.current = {
      ...latest,
      category: aqiCategory(latest.aqi)
    };
  }
}

function renderAll() {
  if (!DATA.daily.length) return;

  DATA.daily = DATA.daily.filter((row) => row.date).sort((a, b) => a.date - b.date);
  DATA.hourly = DATA.hourly.filter((row) => row.datetime).sort((a, b) => a.datetime - b.datetime);
  DATA.monthly = deriveMonthlyFromDaily(DATA.daily);

  computeCurrent();
  updateCurrent();
  renderTrendChart();
  renderForecastChart();
  renderHourlyTrend();
  renderDayNightStats();
  renderCategoryChart();
  renderYoyChart();
  renderHeatmap();
  renderDailyOutlook();
  renderTable();

  els.loadStatus.textContent = `Loaded ${DATA.daily.length} daily rows and ${DATA.hourly.length} hourly rows.`;
}

async function parseCsvText(text, type) {
  if (type === "daily") return d3.csvParse(text, mapDailyRow);
  if (type === "hourly") return d3.csvParse(text, mapHourlyRow);
  return [];
}

async function handleFileLoad(type, file) {
  if (!file) return;
  const rows = await parseCsvText(await file.text(), type);
  if (type === "daily") DATA.daily = rows;
  if (type === "hourly") DATA.hourly = rows;
  if (DATA.daily.length) renderAll();
}

async function loadFromCsvUrls() {
  const sources = getConfig().csvSources || [];

  for (const source of sources) {
    try {
      const [daily, hourly] = await Promise.all([
        d3.csv(source.daily, mapDailyRow),
        d3.csv(source.hourly, mapHourlyRow)
      ]);
      if (daily.length) {
        DATA.daily = daily;
        DATA.hourly = hourly;

        try {
          DATA.mlForecast = await d3.json(source.ml);
        } catch (error) {
          DATA.mlForecast = null;
        }

        renderAll();
        const modelTag = DATA.mlForecast ? " + ML forecast" : "";
        els.loadStatus.textContent = `Loaded data from ${source.daily} and ${source.hourly}${modelTag}.`;
        return;
      }
    } catch (error) {
      // Try next source.
    }
  }

  els.loadStatus.textContent = "Auto-load failed. Use CSV buttons to load daily and hourly files.";
  if (!isManualUploadEnabled()) {
    els.loadStatus.textContent = "Auto-load failed. Check data paths in data/app_config.json.";
  }
}

function bindEvents() {
  document.querySelectorAll(".pollutant-pill").forEach((button) => {
    button.addEventListener("click", () => showInfo(button.dataset.info));
  });

  document.querySelectorAll(".chip[data-chart]").forEach((button) => {
    button.addEventListener("click", () => {
      DATA.viewMode = button.dataset.chart;
      renderTrendChart();
    });
  });

  document.querySelectorAll(".risk-chip").forEach((button) => {
    button.addEventListener("click", () => {
      DATA.sensitivityMode = button.dataset.risk || "general";
      document.querySelectorAll(".risk-chip").forEach((chip) => {
        chip.classList.toggle("active", chip === button);
      });

      if (DATA.current) {
        updateCurrent();
      } else if (els.riskSummary) {
        els.riskSummary.textContent = riskSummaryText(DATA.sensitivityMode);
      }

      if (DATA.daily.length) {
        renderDailyOutlook();
      }
    });
  });

  document.getElementById("dailyFile").addEventListener("change", async (event) => {
    if (!isManualUploadEnabled()) return;
    await handleFileLoad("daily", event.target.files?.[0]);
  });

  document.getElementById("hourlyFile").addEventListener("change", async (event) => {
    if (!isManualUploadEnabled()) return;
    await handleFileLoad("hourly", event.target.files?.[0]);
  });

  document.getElementById("retryLoad").addEventListener("click", () => {
    els.loadStatus.textContent = "Retrying auto-load...";
    loadFromCsvUrls();
  });
}

function boot() {
  loadAppConfig().then(() => {
    renderSourceChips();
    renderRiskControls();
    applyUploadMode();
    bindEvents();
    if (els.riskSummary) {
      els.riskSummary.textContent = riskSummaryText(DATA.sensitivityMode);
    }
    loadFromCsvUrls();
  });
}

boot();
