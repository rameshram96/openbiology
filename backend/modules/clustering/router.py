"""
Cluster Analysis module — router.py
Standard endpoints: /columns, /analyze, /replot/{id}, /preview/{id}/{plot}, /download/{id}/{fmt}
"""

import os
import io
import json
import uuid
import shutil

import pandas as pd
from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse

from core.config import OUTPUTS_DIR
from .analysis import run_clustering, regenerate_plots

router = APIRouter(prefix="/api/clustering", tags=["clustering"])

MODULE_DIR = os.path.join(OUTPUTS_DIR, "clustering")
os.makedirs(MODULE_DIR, exist_ok=True)


def _session_path(session_id: str) -> str:
    path = os.path.join(MODULE_DIR, session_id)
    if not os.path.isdir(path):
        raise HTTPException(status_code=404, detail="Session not found")
    return path


def _read_upload(file: UploadFile) -> pd.DataFrame:
    content = file.file.read()
    name = file.filename.lower()
    try:
        if name.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content))
        elif name.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content))
        elif name.endswith(".tsv"):
            df = pd.read_csv(io.BytesIO(content), sep="\t")
        else:
            raise HTTPException(status_code=400, detail="Unsupported file type. Use CSV, TSV, or Excel.")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not parse file: {e}")
    return df


@router.post("/columns")
async def get_columns(file: UploadFile = File(...)):
    df = _read_upload(file)
    numeric_cols = list(df.select_dtypes(include="number").columns)
    all_cols = list(df.columns)
    return {
        "columns": all_cols,
        "numeric_columns": numeric_cols,
        "n_rows": len(df),
        "preview": df.head(5).fillna("").to_dict(orient="records"),
    }


@router.post("/analyze")
async def analyze(
    file: UploadFile = File(...),
    method: str = Form("kmeans"),
    sample_col: str = Form(None),
    feature_cols: str = Form(None),  # JSON list, optional — if None use all numeric
    n_clusters: int = Form(3),
    linkage_method: str = Form("ward"),
    eps: float = Form(0.5),
    min_samples: int = Form(5),
    auto_k: bool = Form(False),
    max_k: int = Form(10),
    scale: bool = Form(True),
):
    df = _read_upload(file)

    if sample_col == "":
        sample_col = None

    cols = list(df.columns)
    if feature_cols:
        try:
            selected = json.loads(feature_cols)
            cols_to_keep = (selected + [sample_col]) if sample_col else selected
            df = df[[c for c in cols_to_keep if c in df.columns]]
        except Exception:
            pass

    session_id = str(uuid.uuid4())
    session_dir = os.path.join(MODULE_DIR, session_id)
    os.makedirs(session_dir, exist_ok=True)

    data_payload = {
        "rows": df.values.tolist(),
        "columns": list(df.columns),
        "sample_col": sample_col,
    }
    params = {
        "method": method,
        "n_clusters": n_clusters,
        "linkage_method": linkage_method,
        "eps": eps,
        "min_samples": min_samples,
        "auto_k": auto_k,
        "max_k": max_k,
        "scale": scale,
    }

    with open(os.path.join(session_dir, "input.json"), "w") as f:
        json.dump({"data": data_payload, "params": params}, f)

    try:
        result = run_clustering(data_payload, params, session_dir)
    except Exception as e:
        shutil.rmtree(session_dir, ignore_errors=True)
        raise HTTPException(status_code=400, detail=str(e))

    public_result = {k: v for k, v in result.items() if not k.startswith("_")}
    public_result["session_id"] = session_id
    return public_result


@router.post("/replot/{session_id}")
async def replot(
    session_id: str,
    linkage_method: str = Form("ward"),
    scale: bool = Form(True),
):
    session_dir = _session_path(session_id)
    result_path = os.path.join(session_dir, "result.json")
    if not os.path.exists(result_path):
        raise HTTPException(status_code=404, detail="No stored result for this session")

    with open(result_path) as f:
        stored = json.load(f)

    params = {"linkage_method": linkage_method, "scale": scale}
    updated = regenerate_plots(stored, params, session_dir)

    public_result = {k: v for k, v in updated.items() if not k.startswith("_")}
    public_result["session_id"] = session_id
    return public_result


@router.get("/preview/{session_id}/{plot_type}")
async def preview(session_id: str, plot_type: str):
    session_dir = _session_path(session_id)
    valid_plots = {"elbow", "silhouette", "pca_clusters", "dendrogram", "heatmap"}
    if plot_type not in valid_plots:
        raise HTTPException(status_code=400, detail="Invalid plot type")
    path = os.path.join(session_dir, f"{plot_type}.png")
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="Plot not found")
    return FileResponse(path, media_type="image/png", headers={"Cache-Control": "no-cache"})


@router.get("/download/{session_id}/{fmt}")
async def download(session_id: str, fmt: str):
    session_dir = _session_path(session_id)

    if fmt == "excel":
        path = os.path.join(session_dir, "results.xlsx")
        media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        fname = "cluster_analysis_results.xlsx"
    elif fmt in {"elbow_png", "silhouette_png", "pca_clusters_png", "dendrogram_png", "heatmap_png"}:
        plot = fmt.replace("_png", "")
        path = os.path.join(session_dir, f"{plot}.png")
        media = "image/png"
        fname = f"{plot}.png"
    elif fmt in {"elbow_svg", "silhouette_svg", "pca_clusters_svg", "dendrogram_svg", "heatmap_svg"}:
        plot = fmt.replace("_svg", "")
        path = os.path.join(session_dir, f"{plot}.svg")
        media = "image/svg+xml"
        fname = f"{plot}.svg"
    else:
        raise HTTPException(status_code=400, detail="Invalid format")

    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(path, media_type=media, filename=fname)
