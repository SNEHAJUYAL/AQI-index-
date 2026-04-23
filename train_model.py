from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error


@dataclass
class TrainingResult:
    model_name: str
    mae: float
    rmse: float


def aqi_category(aqi: float) -> str:
    if aqi <= 50:
        return "Good"
    if aqi <= 100:
        return "Moderate"
    if aqi <= 150:
        return "Unhealthy for Sensitive"
    if aqi <= 200:
        return "Unhealthy"
    if aqi <= 300:
        return "Very Unhealthy"
    return "Hazardous"


def action_text(aqi: float) -> str:
    if aqi <= 50:
        return "Open windows and continue normal routine."
    if aqi <= 100:
        return "Generally okay, sensitive groups should reduce long exposure."
    if aqi <= 150:
        return "Limit intense outdoor activity and keep hydration high."
    if aqi <= 200:
        return "Avoid prolonged outdoor exercise; use mask outdoors."
    if aqi <= 300:
        return "Stay indoors where possible and use filtered air."
    return "Severe conditions: avoid outdoor exposure and protect vulnerable people."


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    engineered = df.copy()
    engineered["date"] = pd.to_datetime(engineered["date"], errors="coerce")
    engineered = engineered.sort_values("date").dropna(subset=["date"]).reset_index(drop=True)

    engineered["aqi_mean"] = pd.to_numeric(engineered["aqi_mean"], errors="coerce")
    feature_cols = [
        "pm25_mean",
        "pm10_mean",
        "no2_mean",
        "so2_mean",
        "co_mean",
        "o3_mean",
        "temp_mean",
        "humidity_mean",
        "wind_speed_mean",
    ]
    for col in feature_cols:
        engineered[col] = pd.to_numeric(engineered[col], errors="coerce")

    engineered["month"] = engineered["date"].dt.month
    engineered["day"] = engineered["date"].dt.day
    engineered["day_of_week"] = engineered["date"].dt.dayofweek
    engineered["day_of_year"] = engineered["date"].dt.dayofyear
    engineered["week_of_year"] = engineered["date"].dt.isocalendar().week.astype(int)
    engineered["month_sin"] = np.sin(2 * np.pi * engineered["month"] / 12)
    engineered["month_cos"] = np.cos(2 * np.pi * engineered["month"] / 12)
    engineered["day_of_year_sin"] = np.sin(2 * np.pi * engineered["day_of_year"] / 365.25)
    engineered["day_of_year_cos"] = np.cos(2 * np.pi * engineered["day_of_year"] / 365.25)

    engineered["lag_1"] = engineered["aqi_mean"].shift(1)
    engineered["lag_2"] = engineered["aqi_mean"].shift(2)
    engineered["lag_3"] = engineered["aqi_mean"].shift(3)
    engineered["lag_7"] = engineered["aqi_mean"].shift(7)
    engineered["lag_14"] = engineered["aqi_mean"].shift(14)
    engineered["roll_mean_7"] = engineered["aqi_mean"].shift(1).rolling(7).mean()
    engineered["roll_mean_14"] = engineered["aqi_mean"].shift(1).rolling(14).mean()
    engineered["roll_std_7"] = engineered["aqi_mean"].shift(1).rolling(7).std()
    engineered["roll_std_14"] = engineered["aqi_mean"].shift(1).rolling(14).std()

    engineered = engineered.dropna().reset_index(drop=True)
    return engineered


def select_model(x_train: pd.DataFrame, y_train: pd.Series, x_valid: pd.DataFrame, y_valid: pd.Series):
    candidates = {
        "random_forest": RandomForestRegressor(
            n_estimators=800,
            max_depth=18,
            min_samples_leaf=1,
            random_state=42,
            n_jobs=-1,
        ),
        "gradient_boosting": GradientBoostingRegressor(
            random_state=42,
            n_estimators=300,
            learning_rate=0.05,
            max_depth=3,
        ),
    }

    best_name = None
    best_model = None
    best_metrics = None

    for name, model in candidates.items():
        model.fit(x_train, y_train)
        pred = model.predict(x_valid)
        mae = mean_absolute_error(y_valid, pred)
        rmse = float(np.sqrt(mean_squared_error(y_valid, pred)))

        if best_metrics is None or mae < best_metrics.mae:
            best_name = name
            best_model = model
            best_metrics = TrainingResult(model_name=name, mae=float(mae), rmse=rmse)

    return best_name, best_model, best_metrics


def iterative_forecast(
    model,
    history: pd.DataFrame,
    feature_columns: list[str],
    baselines: dict[str, dict[int, float] | float],
    horizon_days: int = 90,
) -> pd.DataFrame:
    base_feature_cols = [
        "pm25_mean",
        "pm10_mean",
        "no2_mean",
        "so2_mean",
        "co_mean",
        "o3_mean",
        "temp_mean",
        "humidity_mean",
        "wind_speed_mean",
    ]

    dynamic = history.copy().sort_values("date").reset_index(drop=True)
    exogenous_defaults = dynamic[base_feature_cols].tail(14).mean(numeric_only=True)
    future_rows: list[dict] = []
    month_mean = baselines.get("month_mean", {})
    dow_mean = baselines.get("dow_mean", {})
    overall_mean = float(baselines.get("overall_mean", dynamic["aqi_mean"].mean()))

    def build_feature_row(current: pd.DataFrame, future_date: pd.Timestamp) -> dict:
        rolling_source = current["aqi_mean"].astype(float)
        row = {
            "month": future_date.month,
            "day": future_date.day,
            "day_of_week": future_date.dayofweek,
            "day_of_year": future_date.timetuple().tm_yday,
            "week_of_year": int(future_date.isocalendar().week),
            "month_sin": float(np.sin(2 * np.pi * future_date.month / 12)),
            "month_cos": float(np.cos(2 * np.pi * future_date.month / 12)),
            "day_of_year_sin": float(np.sin(2 * np.pi * future_date.timetuple().tm_yday / 365.25)),
            "day_of_year_cos": float(np.cos(2 * np.pi * future_date.timetuple().tm_yday / 365.25)),
            "lag_1": float(rolling_source.iloc[-1]),
            "lag_2": float(rolling_source.iloc[-2]),
            "lag_3": float(rolling_source.iloc[-3]),
            "lag_7": float(rolling_source.iloc[-7]),
            "lag_14": float(rolling_source.iloc[-14]),
            "roll_mean_7": float(rolling_source.tail(7).mean()),
            "roll_mean_14": float(rolling_source.tail(14).mean()),
            "roll_std_7": float(rolling_source.tail(7).std(ddof=0)),
            "roll_std_14": float(rolling_source.tail(14).std(ddof=0)),
        }

        for col in base_feature_cols:
            row[col] = float(exogenous_defaults[col])

        return row

    for _ in range(horizon_days):
        last_date = dynamic.iloc[-1]["date"]
        future_date = last_date + pd.Timedelta(days=1)

        feature_row = build_feature_row(dynamic, future_date)

        x_future = pd.DataFrame([feature_row])[feature_columns]
        model_pred = float(model.predict(x_future)[0])
        month_anchor = float(month_mean.get(future_date.month, overall_mean))
        dow_anchor = float(dow_mean.get(future_date.dayofweek, overall_mean))
        trend_anchor = float(dynamic["aqi_mean"].tail(7).mean())
        trend_delta = float(dynamic["aqi_mean"].tail(7).mean() - dynamic["aqi_mean"].tail(14).mean())
        seasonal_anchor = (month_anchor * 0.6) + (dow_anchor * 0.4)
        pred = max(0.0, (model_pred * 0.55) + (seasonal_anchor * 0.35) + ((trend_anchor + trend_delta) * 0.10))

        appended = {
            "date": future_date,
            "aqi_mean": pred,
            **{col: feature_row[col] for col in base_feature_cols},
        }
        dynamic = pd.concat([dynamic, pd.DataFrame([appended])], ignore_index=True)

        future_rows.append({
            "date": future_date.strftime("%Y-%m-%d"),
            "predicted_aqi": round(pred, 2),
            "category": aqi_category(pred),
            "action": action_text(pred),
        })

    return pd.DataFrame(future_rows)


def monthly_summary(forecast_df: pd.DataFrame, months_to_keep: int = 3) -> list[dict]:
    df = forecast_df.copy()
    df["date"] = pd.to_datetime(df["date"])
    df["month_period"] = df["date"].dt.to_period("M")

    grouped = (
        df.groupby("month_period", as_index=False)["predicted_aqi"]
        .mean()
        .sort_values("month_period")
        .head(months_to_keep)
    )

    out = []
    for _, row in grouped.iterrows():
        period = row["month_period"]
        label = period.to_timestamp().strftime("%b %Y")
        out.append({"label": label, "predicted_aqi": round(float(row["predicted_aqi"]), 2)})
    return out


def build_baselines(engineered: pd.DataFrame) -> dict[str, dict[int, float] | float]:
    return {
        "month_mean": engineered.groupby("month")["aqi_mean"].mean().to_dict(),
        "dow_mean": engineered.groupby("day_of_week")["aqi_mean"].mean().to_dict(),
        "overall_mean": float(engineered["aqi_mean"].mean()),
    }


def train_and_export(daily_csv_path: Path, output_json_path: Path) -> None:
    raw = pd.read_csv(daily_csv_path)
    engineered = build_features(raw)

    if len(engineered) < 45:
        raise ValueError("Not enough rows to train model. Need at least 45 valid daily rows.")

    feature_columns = [
        "month",
        "day",
        "day_of_week",
        "day_of_year",
        "week_of_year",
        "month_sin",
        "month_cos",
        "day_of_year_sin",
        "day_of_year_cos",
        "pm25_mean",
        "pm10_mean",
        "no2_mean",
        "so2_mean",
        "co_mean",
        "o3_mean",
        "temp_mean",
        "humidity_mean",
        "wind_speed_mean",
        "lag_1",
        "lag_2",
        "lag_3",
        "lag_7",
        "lag_14",
        "roll_mean_7",
        "roll_mean_14",
        "roll_std_7",
        "roll_std_14",
    ]

    x = engineered[feature_columns]
    y = engineered["aqi_mean"]
    baselines = build_baselines(engineered)

    split_idx = int(len(engineered) * 0.8)
    x_train, y_train = x.iloc[:split_idx], y.iloc[:split_idx]
    x_valid, y_valid = x.iloc[split_idx:], y.iloc[split_idx:]

    model_name, model, metrics = select_model(x_train, y_train, x_valid, y_valid)
    model.fit(x, y)

    history = engineered[["date", "aqi_mean", "pm25_mean", "pm10_mean", "no2_mean", "so2_mean", "co_mean", "o3_mean", "temp_mean", "humidity_mean", "wind_speed_mean"]]
    daily_forecast = iterative_forecast(model, history, feature_columns, baselines, horizon_days=90)
    monthly_forecast = monthly_summary(daily_forecast, months_to_keep=3)

    payload = {
        "model_type": model_name,
        "metrics": {
            "mae": round(metrics.mae, 3),
            "rmse": round(metrics.rmse, 3),
            "validation_rows": int(len(x_valid)),
        },
        "generated_at": pd.Timestamp.now("UTC").isoformat(),
        "daily_forecast": daily_forecast.head(7).to_dict(orient="records"),
        "monthly_forecast": monthly_forecast,
    }

    output_json_path.parent.mkdir(parents=True, exist_ok=True)
    output_json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(f"Model trained: {model_name}")
    print(f"Validation MAE: {metrics.mae:.2f}")
    print(f"Validation RMSE: {metrics.rmse:.2f}")
    print(f"Forecast written to: {output_json_path}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Train AQI model and export forecast JSON.")
    parser.add_argument(
        "--daily",
        default="data/delhi_aqi_daily_2025_2026.csv",
        help="Path to daily AQI CSV file",
    )
    parser.add_argument(
        "--out",
        default="data/ml_forecast.json",
        help="Path to output forecast JSON",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    train_and_export(Path(args.daily), Path(args.out))


if __name__ == "__main__":
    main()
