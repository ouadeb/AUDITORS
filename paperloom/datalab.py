"""CSV data exploration ("Atelier de données"): real descriptive statistics
via pandas, computed locally on data the user pastes or uploads. No data
leaves the machine.
"""
import io

import pandas as pd


def analyze_csv(csv_text):
    csv_text = (csv_text or "").strip()
    if not csv_text:
        raise ValueError("Collez d'abord des données CSV.")
    try:
        df = pd.read_csv(io.StringIO(csv_text))
    except Exception as exc:
        raise ValueError(f"CSV illisible : {exc}")
    if df.empty:
        raise ValueError("Le CSV ne contient aucune ligne de données.")

    columns = []
    for col in df.columns:
        series = df[col]
        if pd.api.types.is_numeric_dtype(series):
            desc = series.describe()
            columns.append({
                "name": str(col),
                "kind": "numérique",
                "count": int(desc.get("count", 0)),
                "mean": round(float(desc.get("mean", 0)), 3),
                "std": round(float(desc.get("std", 0)) if pd.notna(desc.get("std")) else 0.0, 3),
                "min": round(float(desc.get("min", 0)), 3),
                "max": round(float(desc.get("max", 0)), 3),
                "median": round(float(series.median()), 3),
            })
        else:
            vc = series.astype(str).value_counts()
            top = vc.index[0] if len(vc) else ""
            columns.append({
                "name": str(col),
                "kind": "catégoriel",
                "count": int(series.count()),
                "unique": int(series.nunique()),
                "top": str(top),
                "top_freq": int(vc.iloc[0]) if len(vc) else 0,
            })

    return {
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "columns": columns,
    }
