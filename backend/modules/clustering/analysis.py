"""
Cluster Analysis module — analysis.py
Supports: K-Means, Hierarchical (Agglomerative), DBSCAN
Outputs: elbow curve, silhouette plot, PCA cluster overlay, dendrogram, cluster heatmap
"""

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
import seaborn as sns
from matplotlib.gridspec import GridSpec
from scipy.cluster.hierarchy import dendrogram, linkage, fcluster
from scipy.spatial.distance import pdist
from sklearn.cluster import KMeans, DBSCAN, AgglomerativeClustering
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score, silhouette_samples
from openpyxl import Workbook
from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
import os
import json
import warnings
warnings.filterwarnings("ignore")

# ── Colorblind-safe palette ──────────────────────────────────────────────────
CB_PALETTE = [
    "#0072B2", "#D55E00", "#009E73", "#E69F00",
    "#CC79A7", "#56B4E9", "#737373", "#1C1C1C",
    "#F0E442", "#AA4499", "#88CCEE", "#44AA99",
]

HEADER_FILL = PatternFill("solid", fgColor="1C3557")
HEADER_FONT = Font(bold=True, color="FFFFFF")


def _style_excel_header(ws):
    for cell in ws[1]:
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center")
    thin = Side(style="thin")
    for row in ws.iter_rows():
        for cell in row:
            cell.border = Border(left=thin, right=thin, top=thin, bottom=thin)


def _scale_data(df_num):
    scaler = StandardScaler()
    X = scaler.fit_transform(df_num.values)
    return X, scaler


def _pca_coords(X, n_components=2):
    pca = PCA(n_components=min(n_components, X.shape[1]))
    coords = pca.fit_transform(X)
    var_exp = pca.explained_variance_ratio_ * 100
    return coords, var_exp


def _elbow_plot(X, max_k, session_dir):
    ks = list(range(2, min(max_k + 1, len(X))))
    inertias, sil_scores = [], []
    for k in ks:
        km = KMeans(n_clusters=k, random_state=42, n_init=10)
        labels = km.fit_predict(X)
        inertias.append(km.inertia_)
        if len(set(labels)) > 1:
            sil_scores.append(silhouette_score(X, labels))
        else:
            sil_scores.append(0)

    fig, axes = plt.subplots(1, 2, figsize=(10, 4))
    fig.patch.set_facecolor("#F7F7F5")

    ax1 = axes[0]
    ax1.plot(ks, inertias, "o-", color="#0072B2", lw=2, ms=7)
    ax1.set_xlabel("Number of clusters (k)", fontsize=11)
    ax1.set_ylabel("Within-cluster sum of squares", fontsize=11)
    ax1.set_title("Elbow Curve", fontsize=13, fontweight="bold")
    ax1.set_facecolor("#F7F7F5")
    ax1.grid(True, alpha=0.3)

    ax2 = axes[1]
    ax2.plot(ks, sil_scores, "s-", color="#D55E00", lw=2, ms=7)
    ax2.set_xlabel("Number of clusters (k)", fontsize=11)
    ax2.set_ylabel("Average silhouette score", fontsize=11)
    ax2.set_title("Silhouette Score vs k", fontsize=13, fontweight="bold")
    ax2.set_facecolor("#F7F7F5")
    ax2.grid(True, alpha=0.3)

    # Mark best k
    best_k_idx = int(np.argmax(sil_scores))
    best_k = ks[best_k_idx]
    ax2.axvline(best_k, color="#009E73", ls="--", lw=1.5, label=f"Best k={best_k}")
    ax2.legend(fontsize=10)

    plt.tight_layout()
    fig.savefig(os.path.join(session_dir, "elbow.png"), dpi=150, bbox_inches="tight")
    fig.savefig(os.path.join(session_dir, "elbow.svg"), bbox_inches="tight")
    plt.close(fig)
    return best_k, dict(zip(ks, sil_scores))


def _silhouette_plot(X, labels, method_name, session_dir):
    unique_labels = sorted(set(labels))
    n_clusters = len(unique_labels)
    sil_vals = silhouette_samples(X, labels)
    avg_sil = silhouette_score(X, labels)

    fig, ax = plt.subplots(figsize=(8, max(4, n_clusters * 1.2)))
    fig.patch.set_facecolor("#F7F7F5")
    ax.set_facecolor("#F7F7F5")

    y_lower = 10
    for i, cl in enumerate(unique_labels):
        cl_sil = np.sort(sil_vals[labels == cl])
        size = cl_sil.shape[0]
        y_upper = y_lower + size
        color = CB_PALETTE[i % len(CB_PALETTE)]
        ax.fill_betweenx(np.arange(y_lower, y_upper), 0, cl_sil, alpha=0.8, color=color)
        ax.text(-0.05, y_lower + 0.5 * size, f"C{cl+1 if cl != -1 else 'noise'}", fontsize=9)
        y_lower = y_upper + 10

    ax.axvline(avg_sil, color="#CC0000", ls="--", lw=1.5, label=f"Avg = {avg_sil:.3f}")
    ax.set_xlabel("Silhouette coefficient", fontsize=11)
    ax.set_ylabel("Cluster", fontsize=11)
    ax.set_title(f"Silhouette Plot — {method_name}", fontsize=13, fontweight="bold")
    ax.legend(fontsize=10)
    ax.grid(True, alpha=0.3, axis="x")

    plt.tight_layout()
    fig.savefig(os.path.join(session_dir, "silhouette.png"), dpi=150, bbox_inches="tight")
    fig.savefig(os.path.join(session_dir, "silhouette.svg"), bbox_inches="tight")
    plt.close(fig)
    return float(avg_sil)


def _pca_cluster_plot(coords, labels, var_exp, method_name, sample_names, session_dir):
    unique_labels = sorted(set(labels))
    fig, ax = plt.subplots(figsize=(8, 6))
    fig.patch.set_facecolor("#F7F7F5")
    ax.set_facecolor("#F7F7F5")

    markers = ["o", "s", "^", "D", "v", "P", "*", "X"]
    for i, cl in enumerate(unique_labels):
        mask = labels == cl
        color = CB_PALETTE[i % len(CB_PALETTE)]
        marker = markers[i % len(markers)]
        label = f"Noise" if cl == -1 else f"Cluster {cl+1}"
        ax.scatter(
            coords[mask, 0], coords[mask, 1],
            color=color, marker=marker, s=80, alpha=0.85,
            label=label, edgecolors="white", linewidths=0.5,
        )

    # Annotate sample names if ≤ 40 samples
    if sample_names is not None and len(sample_names) <= 40:
        for idx, name in enumerate(sample_names):
            ax.annotate(
                str(name), (coords[idx, 0], coords[idx, 1]),
                fontsize=7, alpha=0.7, ha="center", va="bottom",
                xytext=(0, 5), textcoords="offset points",
            )

    ax.set_xlabel(f"PC1 ({var_exp[0]:.1f}%)", fontsize=11)
    ax.set_ylabel(f"PC2 ({var_exp[1]:.1f}% )" if len(var_exp) > 1 else "PC2", fontsize=11)
    ax.set_title(f"PCA Score Plot — {method_name}", fontsize=13, fontweight="bold")
    ax.legend(fontsize=9, framealpha=0.8)
    ax.grid(True, alpha=0.3)

    plt.tight_layout()
    fig.savefig(os.path.join(session_dir, "pca_clusters.png"), dpi=150, bbox_inches="tight")
    fig.savefig(os.path.join(session_dir, "pca_clusters.svg"), bbox_inches="tight")
    plt.close(fig)


def _dendrogram_plot(X, sample_names, linkage_method, session_dir):
    Z = linkage(X, method=linkage_method)
    n = len(sample_names) if sample_names else X.shape[0]
    fig_height = max(6, n * 0.25)
    fig, ax = plt.subplots(figsize=(12, fig_height))
    fig.patch.set_facecolor("#F7F7F5")
    ax.set_facecolor("#F7F7F5")

    dendrogram(
        Z,
        labels=sample_names,
        orientation="top",
        leaf_rotation=90,
        leaf_font_size=max(5, min(10, 200 // max(n, 1))),
        color_threshold=0.7 * max(Z[:, 2]),
        above_threshold_color="#AAAAAA",
        ax=ax,
    )
    ax.set_title(f"Dendrogram — {linkage_method.capitalize()} linkage", fontsize=13, fontweight="bold")
    ax.set_xlabel("Samples", fontsize=11)
    ax.set_ylabel("Distance", fontsize=11)

    plt.tight_layout()
    fig.savefig(os.path.join(session_dir, "dendrogram.png"), dpi=150, bbox_inches="tight")
    fig.savefig(os.path.join(session_dir, "dendrogram.svg"), bbox_inches="tight")
    plt.close(fig)
    return Z


def _cluster_heatmap(df_num, labels, sample_names, session_dir):
    df_plot = df_num.copy()
    if sample_names is not None:
        df_plot.index = sample_names
    df_scaled = pd.DataFrame(
        StandardScaler().fit_transform(df_plot),
        index=df_plot.index,
        columns=df_plot.columns,
    )
    # Sort by cluster
    order = np.argsort(labels)
    df_sorted = df_scaled.iloc[order]
    sorted_labels = labels[order]

    unique_labels = sorted(set(sorted_labels))
    row_colors = [CB_PALETTE[int(cl) % len(CB_PALETTE)] if cl != -1 else "#AAAAAA"
                  for cl in sorted_labels]

    n_rows, n_cols = df_sorted.shape
    fig_h = max(5, n_rows * 0.3)
    fig_w = max(7, n_cols * 0.7)

    fig, (ax_legend, ax_hm) = plt.subplots(
        1, 2, figsize=(fig_w + 1.5, fig_h),
        gridspec_kw={"width_ratios": [0.05, 1]},
    )
    fig.patch.set_facecolor("#F7F7F5")

    # Cluster color strip
    color_matrix = np.array([[CB_PALETTE[int(cl) % len(CB_PALETTE)] if cl != -1 else "#AAAAAA"]
                              for cl in sorted_labels])
    ax_legend.imshow(
        [[i] for i in range(len(sorted_labels))],
        aspect="auto", cmap=None,
    )
    ax_legend.set_visible(False)
    for i, (cl, color) in enumerate(zip(sorted_labels, row_colors)):
        ax_legend.add_patch(mpatches.Rectangle((0, i - 0.5), 1, 1, color=color, transform=ax_legend.transData))
    ax_legend.set_xlim(0, 1)
    ax_legend.set_ylim(-0.5, len(sorted_labels) - 0.5)
    ax_legend.set_visible(True)
    ax_legend.axis("off")

    sns.heatmap(
        df_sorted,
        ax=ax_hm,
        cmap="RdBu_r",
        center=0,
        vmin=-2.5, vmax=2.5,
        yticklabels=True if n_rows <= 60 else False,
        xticklabels=True,
        linewidths=0 if n_rows > 50 else 0.3,
        cbar_kws={"label": "Z-score", "shrink": 0.6},
    )
    ax_hm.set_title("Cluster Heatmap (Z-score)", fontsize=13, fontweight="bold", pad=10)
    ax_hm.tick_params(axis="x", labelsize=8, rotation=45)
    ax_hm.tick_params(axis="y", labelsize=7)

    # Legend patches for clusters
    handles = [mpatches.Patch(color=CB_PALETTE[int(cl) % len(CB_PALETTE)] if cl != -1 else "#AAAAAA",
                               label=f"Noise" if cl == -1 else f"Cluster {int(cl)+1}")
               for cl in unique_labels]
    ax_hm.legend(handles=handles, bbox_to_anchor=(1.15, 1), loc="upper left", fontsize=9)

    plt.tight_layout()
    fig.savefig(os.path.join(session_dir, "heatmap.png"), dpi=150, bbox_inches="tight")
    fig.savefig(os.path.join(session_dir, "heatmap.svg"), bbox_inches="tight")
    plt.close(fig)


def _save_excel(df_num, labels, sample_names, cluster_summary, session_dir):
    wb = Workbook()

    # Sheet 1: Cluster assignments
    ws1 = wb.active
    ws1.title = "Cluster Assignments"
    header = ["Sample", "Cluster"] + list(df_num.columns)
    ws1.append(header)
    for i, (idx, row) in enumerate(df_num.iterrows()):
        cl = labels[i]
        sname = sample_names[i] if sample_names else str(idx)
        cl_label = "Noise" if cl == -1 else f"Cluster {int(cl)+1}"
        ws1.append([sname, cl_label] + list(row.values))
    _style_excel_header(ws1)
    for col in ws1.columns:
        ws1.column_dimensions[col[0].column_letter].width = 14

    # Sheet 2: Cluster summary (mean per cluster)
    ws2 = wb.create_sheet("Cluster Summary")
    ws2.append(["Cluster", "n"] + list(cluster_summary.columns[2:]))
    for _, row in cluster_summary.iterrows():
        ws2.append(list(row.values))
    _style_excel_header(ws2)
    for col in ws2.columns:
        ws2.column_dimensions[col[0].column_letter].width = 14

    path = os.path.join(session_dir, "results.xlsx")
    wb.save(path)


def run_clustering(data: dict, params: dict, session_dir: str) -> dict:
    """
    Main entry point.
    data: {rows: [[...]], columns: [...], sample_col: str|None}
    params: {
        method: "kmeans" | "hierarchical" | "dbscan",
        n_clusters: int,           # kmeans / hierarchical
        linkage_method: str,       # hierarchical: ward|complete|average|single
        eps: float,                # dbscan
        min_samples: int,          # dbscan
        auto_k: bool,              # kmeans: use silhouette to pick best k
        max_k: int,                # kmeans elbow search range
        scale: bool,
    }
    """
    os.makedirs(session_dir, exist_ok=True)

    # ── Build DataFrame ──────────────────────────────────────────────────────
    df = pd.DataFrame(data["rows"], columns=data["columns"])
    sample_col = data.get("sample_col")

    if sample_col and sample_col in df.columns:
        sample_names = list(df[sample_col].astype(str))
        df_num = df.drop(columns=[sample_col]).select_dtypes(include=[np.number])
    else:
        sample_names = [str(i) for i in range(len(df))]
        df_num = df.select_dtypes(include=[np.number])

    df_num = df_num.dropna()
    if df_num.shape[0] < 3 or df_num.shape[1] < 1:
        raise ValueError("Need at least 3 samples and 1 numeric variable.")

    # ── Scale ────────────────────────────────────────────────────────────────
    if params.get("scale", True):
        X, _ = _scale_data(df_num)
    else:
        X = df_num.values.copy()

    method = params.get("method", "kmeans")
    auto_k = params.get("auto_k", False)
    max_k = int(params.get("max_k", 10))
    n_clusters = int(params.get("n_clusters", 3))
    linkage_method = params.get("linkage_method", "ward")
    eps = float(params.get("eps", 0.5))
    min_samples = int(params.get("min_samples", 5))

    best_k_from_elbow = None
    sil_by_k = {}

    # ── Elbow plot (always for kmeans; optional context for others) ───────────
    if method == "kmeans" or auto_k:
        best_k_from_elbow, sil_by_k = _elbow_plot(X, max_k, session_dir)
        if auto_k:
            n_clusters = best_k_from_elbow

    # ── Fit clustering ────────────────────────────────────────────────────────
    if method == "kmeans":
        model = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
        labels = model.fit_predict(X)
        method_label = f"K-Means (k={n_clusters})"

    elif method == "hierarchical":
        model = AgglomerativeClustering(n_clusters=n_clusters, linkage=linkage_method)
        labels = model.fit_predict(X)
        method_label = f"Hierarchical / {linkage_method.capitalize()} (k={n_clusters})"
        _dendrogram_plot(X, sample_names, linkage_method, session_dir)

    elif method == "dbscan":
        model = DBSCAN(eps=eps, min_samples=min_samples)
        labels = model.fit_predict(X)
        n_clusters = len(set(labels)) - (1 if -1 in labels else 0)
        method_label = f"DBSCAN (eps={eps}, minPts={min_samples}, clusters={n_clusters})"

    else:
        raise ValueError(f"Unknown method: {method}")

    labels = np.array(labels)

    # ── Silhouette (skip if only 1 cluster or noise-only) ─────────────────────
    valid_mask = labels != -1
    avg_sil = None
    if len(set(labels[valid_mask])) > 1:
        avg_sil = _silhouette_plot(X[valid_mask], labels[valid_mask], method_label, session_dir)
    else:
        # Create blank silhouette placeholder
        fig, ax = plt.subplots(figsize=(6, 3))
        ax.text(0.5, 0.5, "Silhouette not available\n(only 1 cluster found)",
                ha="center", va="center", fontsize=12, color="#AAAAAA")
        ax.axis("off")
        fig.savefig(os.path.join(session_dir, "silhouette.png"), dpi=150)
        fig.savefig(os.path.join(session_dir, "silhouette.svg"))
        plt.close(fig)

    # ── PCA cluster overlay ───────────────────────────────────────────────────
    coords, var_exp = _pca_coords(X)
    _pca_cluster_plot(coords, labels, var_exp, method_label, sample_names, session_dir)

    # ── Cluster heatmap ───────────────────────────────────────────────────────
    _cluster_heatmap(df_num, labels, sample_names, session_dir)

    # ── Cluster summary table ─────────────────────────────────────────────────
    df_num_copy = df_num.copy()
    df_num_copy["__cluster__"] = labels
    df_num_copy["__sample__"] = sample_names
    summary_rows = []
    for cl in sorted(set(labels)):
        mask = labels == cl
        row = {"Cluster": "Noise" if cl == -1 else f"Cluster {int(cl)+1}", "n": int(mask.sum())}
        row.update(df_num.columns.to_series().apply(
            lambda c: round(float(df_num.loc[df_num.index[mask], c].mean()), 4)
        ).to_dict())
        summary_rows.append(row)
    cluster_summary = pd.DataFrame(summary_rows)

    # ── Excel export ──────────────────────────────────────────────────────────
    _save_excel(df_num, labels, sample_names, cluster_summary, session_dir)

    # ── Build result dict ─────────────────────────────────────────────────────
    assignments = []
    for i, (sn, cl) in enumerate(zip(sample_names, labels)):
        assignments.append({
            "sample": sn,
            "cluster": int(cl),
            "cluster_label": "Noise" if cl == -1 else f"Cluster {int(cl)+1}",
        })

    result = {
        "method": method,
        "method_label": method_label,
        "n_clusters": int(n_clusters),
        "avg_silhouette": avg_sil,
        "best_k_elbow": best_k_from_elbow,
        "sil_by_k": sil_by_k,
        "assignments": assignments,
        "cluster_summary": cluster_summary.to_dict(orient="records"),
        "n_samples": int(len(labels)),
        "n_features": int(df_num.shape[1]),
        "plots": {
            "elbow": os.path.exists(os.path.join(session_dir, "elbow.png")),
            "silhouette": True,
            "pca_clusters": True,
            "dendrogram": method == "hierarchical",
            "heatmap": True,
        },
        # Store raw data for replot
        "_raw_rows": df_num.values.tolist(),
        "_raw_columns": list(df_num.columns),
        "_sample_names": sample_names,
        "_labels": labels.tolist(),
        "_pca_coords": coords.tolist(),
        "_var_exp": var_exp.tolist(),
    }

    with open(os.path.join(session_dir, "result.json"), "w") as f:
        json.dump(result, f)

    return result


def regenerate_plots(stored: dict, params: dict, session_dir: str) -> dict:
    """
    Redraw all plots from stored data without re-running clustering.
    params may include: linkage_method (changes dendrogram)
    """
    df_num = pd.DataFrame(stored["_raw_rows"], columns=stored["_raw_columns"])
    sample_names = stored["_sample_names"]
    labels = np.array(stored["_labels"])
    coords = np.array(stored["_pca_coords"])
    var_exp = stored["_var_exp"]
    method = stored["method"]
    method_label = stored.get("method_label", method)
    linkage_method = params.get("linkage_method", "ward")

    if params.get("scale", True):
        X, _ = _scale_data(df_num)
    else:
        X = df_num.values.copy()

    valid_mask = labels != -1
    if len(set(labels[valid_mask])) > 1:
        _silhouette_plot(X[valid_mask], labels[valid_mask], method_label, session_dir)

    _pca_cluster_plot(coords, labels, var_exp, method_label, sample_names, session_dir)
    _cluster_heatmap(df_num, labels, sample_names, session_dir)

    if method == "hierarchical":
        _dendrogram_plot(X, sample_names, linkage_method, session_dir)

    stored["plots"]["dendrogram"] = method == "hierarchical"
    with open(os.path.join(session_dir, "result.json"), "w") as f:
        json.dump(stored, f)

    return stored
