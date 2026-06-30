import React, { useState, useRef } from "react";

const API_BASE = "https://openbiology-backend.onrender.com";

const COLORS = {
  blue: "#0072B2",
  vermillion: "#D55E00",
  green: "#009E73",
  amber: "#E69F00",
  pink: "#CC79A7",
  skyblue: "#56B4E9",
  gray: "#737373",
  dark: "#1C1C1C",
  bg: "#F7F7F5",
  card: "#fff",
  border: "#EBEBEB",
  error: "#CC0000",
};

const DEFAULT_PENDING = {
  method: "kmeans",
  sampleCol: "",
  featureCols: [],
  nClusters: 3,
  linkageMethod: "ward",
  eps: 0.5,
  minSamples: 5,
  autoK: false,
  maxK: 10,
  scale: true,
};

const PLOT_TABS = [
  { key: "pca_clusters", label: "PCA Clusters" },
  { key: "elbow", label: "Elbow / Silhouette-k" },
  { key: "silhouette", label: "Silhouette Plot" },
  { key: "dendrogram", label: "Dendrogram" },
  { key: "heatmap", label: "Cluster Heatmap" },
];

function SectionLabel({ children }) {
  return (
    <div
      style={{
        fontSize: "0.6rem",
        color: "#AAAAAA",
        textTransform: "uppercase",
        fontFamily: "'DM Mono', monospace",
        letterSpacing: 1.2,
        marginBottom: 6,
      }}
    >
      {children}
    </div>
  );
}

export default function ClusteringModule() {
  const [file, setFile] = useState(null);
  const [columnsInfo, setColumnsInfo] = useState(null);
  const [pending, setPending] = useState(DEFAULT_PENDING);
  const [params, setParams] = useState(null);
  const [result, setResult] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("pca_clusters");
  const [plotKey, setPlotKey] = useState(0);
  const fileInputRef = useRef(null);

  const dirty = params === null || JSON.stringify(pending) !== JSON.stringify(params);
  const needsReanalysis = (() => {
    if (!params) return true;
    const visualOnlyKeys = ["linkageMethod"]; // dendrogram-only redraw param
    const keys = Object.keys(pending);
    for (const k of keys) {
      if (visualOnlyKeys.includes(k)) continue;
      if (JSON.stringify(pending[k]) !== JSON.stringify(params[k])) return true;
    }
    return false;
  })();

  // ── File handling ──────────────────────────────────────────────────────
  async function handleFileSelect(f) {
    if (!f) return;
    setFile(f);
    setError(null);
    setResult(null);
    setSessionId(null);
    setParams(null);

    const formData = new FormData();
    formData.append("file", f);
    try {
      const res = await fetch(`${API_BASE}/api/clustering/columns`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed to read file");
      const data = await res.json();
      setColumnsInfo(data);
      setPending((p) => ({
        ...p,
        sampleCol: data.columns.find((c) => !data.numeric_columns.includes(c)) || "",
        featureCols: data.numeric_columns,
      }));
    } catch (e) {
      setError(e.message);
    }
  }

  function toggleFeatureCol(col) {
    setPending((p) => {
      const exists = p.featureCols.includes(col);
      return {
        ...p,
        featureCols: exists
          ? p.featureCols.filter((c) => c !== col)
          : [...p.featureCols, col],
      };
    });
  }

  // ── Run analysis ───────────────────────────────────────────────────────
  async function runAnalysis() {
    if (!file) {
      setError("Please upload a data file first.");
      return;
    }
    if (pending.featureCols.length < 1) {
      setError("Select at least one numeric variable for clustering.");
      return;
    }
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("method", pending.method);
    if (pending.sampleCol) formData.append("sample_col", pending.sampleCol);
    formData.append("feature_cols", JSON.stringify(pending.featureCols));
    formData.append("n_clusters", pending.nClusters);
    formData.append("linkage_method", pending.linkageMethod);
    formData.append("eps", pending.eps);
    formData.append("min_samples", pending.minSamples);
    formData.append("auto_k", pending.autoK);
    formData.append("max_k", pending.maxK);
    formData.append("scale", pending.scale);

    try {
      const res = await fetch(`${API_BASE}/api/clustering/analyze`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Analysis failed");
      const data = await res.json();
      setResult(data);
      setSessionId(data.session_id);
      setParams({ ...pending });
      setPlotKey((k) => k + 1);
      setActiveTab("pca_clusters");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  // ── Replot (visual-only, e.g. linkage method change post-hierarchical) ──
  async function updatePlots() {
    if (!sessionId) return;
    setLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("linkage_method", pending.linkageMethod);
    formData.append("scale", pending.scale);

    try {
      const res = await fetch(`${API_BASE}/api/clustering/replot/${sessionId}`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Replot failed");
      const data = await res.json();
      setResult(data);
      setParams({ ...pending });
      setPlotKey((k) => k + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function downloadFile(fmt) {
    if (!sessionId) return;
    window.open(`${API_BASE}/api/clustering/download/${sessionId}/${fmt}`, "_blank");
  }

  // ── Button state ──────────────────────────────────────────────────────
  let buttonLabel = "▶ Run Analysis";
  let buttonColor = COLORS.blue;
  let buttonAction = runAnalysis;
  let buttonDisabled = loading || !file;

  if (sessionId && dirty && needsReanalysis) {
    buttonLabel = "⟳ Re-run";
    buttonColor = COLORS.vermillion;
    buttonAction = runAnalysis;
  } else if (sessionId && dirty && !needsReanalysis) {
    buttonLabel = "⟳ Update Plots";
    buttonColor = COLORS.amber;
    buttonAction = updatePlots;
  } else if (sessionId && !dirty) {
    buttonLabel = "✓ Up to date";
    buttonColor = COLORS.green;
    buttonDisabled = true;
  }
  if (loading) buttonLabel = "Working…";

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", fontFamily: "'DM Sans', sans-serif" }}>
      <link
        href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=DM+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />

      {/* Dark module header */}
      <div style={{ background: COLORS.dark, color: "#fff", padding: "28px 32px" }}>
        <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 700 }}>Cluster Analysis</h1>
        <p style={{ margin: "6px 0 0", color: "#AAAAAA", fontSize: "0.9rem" }}>
          K-Means · Hierarchical · DBSCAN — group samples by similarity across numeric traits
        </p>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 20px 60px", display: "flex", gap: 20 }}>
        {/* ── Controls panel ─────────────────────────────────────────── */}
        <div style={{ width: 320, flexShrink: 0 }}>
          <Card>
            <SectionLabel>Data</SectionLabel>
            <DropZone
              file={file}
              onSelect={handleFileSelect}
              fileInputRef={fileInputRef}
            />
            {columnsInfo && (
              <div style={{ marginTop: 10, fontSize: "0.8rem", color: COLORS.gray }}>
                {columnsInfo.n_rows} rows · {columnsInfo.numeric_columns.length} numeric columns detected
              </div>
            )}
          </Card>

          {columnsInfo && (
            <>
              <Card>
                <SectionLabel>Sample ID column (optional)</SectionLabel>
                <select
                  style={selectStyle}
                  value={pending.sampleCol}
                  onChange={(e) => setPending((p) => ({ ...p, sampleCol: e.target.value }))}
                >
                  <option value="">— row index —</option>
                  {columnsInfo.columns.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Card>

              <Card>
                <SectionLabel>Features to cluster on</SectionLabel>
                <div style={{ maxHeight: 160, overflowY: "auto", border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: 8 }}>
                  {columnsInfo.numeric_columns.map((c) => (
                    <label key={c} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", padding: "3px 0", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={pending.featureCols.includes(c)}
                        onChange={() => toggleFeatureCol(c)}
                      />
                      {c}
                    </label>
                  ))}
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", marginTop: 8, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={pending.scale}
                    onChange={(e) => setPending((p) => ({ ...p, scale: e.target.checked }))}
                  />
                  Standardize (z-score) before clustering
                </label>
              </Card>

              <Card>
                <SectionLabel>Method</SectionLabel>
                <select
                  style={selectStyle}
                  value={pending.method}
                  onChange={(e) => setPending((p) => ({ ...p, method: e.target.value }))}
                >
                  <option value="kmeans">K-Means</option>
                  <option value="hierarchical">Hierarchical (Agglomerative)</option>
                  <option value="dbscan">DBSCAN (density-based)</option>
                </select>

                {pending.method === "kmeans" && (
                  <div style={{ marginTop: 12 }}>
                    <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={pending.autoK}
                        onChange={(e) => setPending((p) => ({ ...p, autoK: e.target.checked }))}
                      />
                      Auto-select k (best silhouette)
                    </label>
                    {!pending.autoK && (
                      <NumberField
                        label="Number of clusters (k)"
                        value={pending.nClusters}
                        onChange={(v) => setPending((p) => ({ ...p, nClusters: v }))}
                        min={2} max={20}
                      />
                    )}
                    {pending.autoK && (
                      <NumberField
                        label="Search up to k ="
                        value={pending.maxK}
                        onChange={(v) => setPending((p) => ({ ...p, maxK: v }))}
                        min={3} max={20}
                      />
                    )}
                  </div>
                )}

                {pending.method === "hierarchical" && (
                  <div style={{ marginTop: 12 }}>
                    <NumberField
                      label="Number of clusters (k)"
                      value={pending.nClusters}
                      onChange={(v) => setPending((p) => ({ ...p, nClusters: v }))}
                      min={2} max={20}
                    />
                    <SectionLabel>Linkage</SectionLabel>
                    <select
                      style={selectStyle}
                      value={pending.linkageMethod}
                      onChange={(e) => setPending((p) => ({ ...p, linkageMethod: e.target.value }))}
                    >
                      <option value="ward">Ward</option>
                      <option value="complete">Complete</option>
                      <option value="average">Average</option>
                      <option value="single">Single</option>
                    </select>
                  </div>
                )}

                {pending.method === "dbscan" && (
                  <div style={{ marginTop: 12 }}>
                    <NumberField
                      label="eps (neighborhood radius)"
                      value={pending.eps}
                      onChange={(v) => setPending((p) => ({ ...p, eps: v }))}
                      min={0.05} max={5} step={0.05}
                    />
                    <NumberField
                      label="min_samples"
                      value={pending.minSamples}
                      onChange={(v) => setPending((p) => ({ ...p, minSamples: v }))}
                      min={2} max={50}
                    />
                  </div>
                )}
              </Card>

              <button
                onClick={buttonAction}
                disabled={buttonDisabled}
                style={{
                  width: "100%",
                  padding: "12px 0",
                  background: buttonDisabled ? "#CCCCCC" : buttonColor,
                  color: "#fff",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 600,
                  fontSize: "0.9rem",
                  cursor: buttonDisabled ? "default" : "pointer",
                  marginTop: 4,
                  transition: "background 0.15s",
                }}
              >
                {buttonLabel}
              </button>

              {error && (
                <div style={{ marginTop: 10, color: COLORS.error, fontSize: "0.82rem" }}>
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Results panel ──────────────────────────────────────────── */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {!result && (
            <EmptyState />
          )}

          {result && (
            <>
              <SummaryStrip result={result} />

              {/* Tabs */}
              <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
                {PLOT_TABS.filter((t) => result.plots && result.plots[t.key]).map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 8,
                      border: `1.5px solid ${activeTab === t.key ? COLORS.blue : COLORS.border}`,
                      background: activeTab === t.key ? COLORS.blue : "#fff",
                      color: activeTab === t.key ? "#fff" : COLORS.dark,
                      fontSize: "0.82rem",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <Card>
                <img
                  src={`${API_BASE}/api/clustering/preview/${sessionId}/${activeTab}?t=${plotKey}`}
                  alt={activeTab}
                  style={{ width: "100%", borderRadius: 8, display: "block" }}
                />
                <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                  <DownloadBtn label="PNG" onClick={() => downloadFile(`${activeTab}_png`)} />
                  <DownloadBtn label="SVG" onClick={() => downloadFile(`${activeTab}_svg`)} />
                  <DownloadBtn label="Excel (all results)" onClick={() => downloadFile("excel")} primary />
                </div>
              </Card>

              <Card>
                <SectionLabel>Cluster summary (mean trait values)</SectionLabel>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem" }}>
                    <thead>
                      <tr style={{ background: "#1C3557", color: "#fff" }}>
                        {result.cluster_summary[0] &&
                          Object.keys(result.cluster_summary[0]).map((k) => (
                            <th key={k} style={{ padding: "8px 10px", textAlign: "left", fontWeight: 600 }}>{k}</th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.cluster_summary.map((row, i) => (
                        <tr key={i} style={{ borderBottom: `1px solid ${COLORS.border}` }}>
                          {Object.values(row).map((v, j) => (
                            <td key={j} style={{ padding: "8px 10px" }}>{v}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Small components ──────────────────────────────────────────────────────

function Card({ children }) {
  return (
    <div
      style={{
        background: COLORS.card,
        border: `1.5px solid ${COLORS.border}`,
        borderRadius: 14,
        padding: 18,
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  );
}

function NumberField({ label, value, onChange, min, max, step = 1 }) {
  return (
    <div style={{ marginTop: 10 }}>
      <SectionLabel>{label}</SectionLabel>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ ...selectStyle, width: "100%" }}
      />
    </div>
  );
}

function DropZone({ file, onSelect, fileInputRef }) {
  return (
    <div
      onClick={() => fileInputRef.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files?.[0]) onSelect(e.dataTransfer.files[0]);
      }}
      style={{
        border: `2px dashed ${COLORS.border}`,
        borderRadius: 10,
        padding: "20px 14px",
        textAlign: "center",
        cursor: "pointer",
        background: COLORS.bg,
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.xlsx,.xls"
        style={{ display: "none" }}
        onChange={(e) => onSelect(e.target.files?.[0])}
      />
      <div style={{ fontSize: "0.85rem", color: COLORS.dark, fontWeight: 500 }}>
        {file ? file.name : "Click or drop CSV / Excel file"}
      </div>
      {!file && (
        <div style={{ fontSize: "0.72rem", color: COLORS.gray, marginTop: 4 }}>
          Rows = samples, columns = traits
        </div>
      )}
    </div>
  );
}

function DownloadBtn({ label, onClick, primary }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: "8px 14px",
        borderRadius: 8,
        border: primary ? "none" : `1.5px solid ${COLORS.border}`,
        background: primary ? COLORS.green : "#fff",
        color: primary ? "#fff" : COLORS.dark,
        fontSize: "0.8rem",
        fontWeight: 500,
        cursor: "pointer",
      }}
    >
      ⬇ {label}
    </button>
  );
}

function SummaryStrip({ result }) {
  const items = [
    ["Method", result.method_label],
    ["Samples", result.n_samples],
    ["Features", result.n_features],
    ["Clusters", result.n_clusters],
    [
      "Avg. silhouette",
      result.avg_silhouette != null ? result.avg_silhouette.toFixed(3) : "—",
    ],
  ];
  return (
    <div style={{ display: "flex", gap: 0, marginBottom: 14, background: "#fff", border: `1.5px solid ${COLORS.border}`, borderRadius: 14, overflow: "hidden" }}>
      {items.map(([label, value], i) => (
        <div key={label} style={{ flex: 1, padding: "14px 16px", borderRight: i < items.length - 1 ? `1px solid ${COLORS.border}` : "none" }}>
          <div style={{ fontSize: "0.65rem", color: "#AAAAAA", textTransform: "uppercase", fontFamily: "'DM Mono', monospace", letterSpacing: 1 }}>
            {label}
          </div>
          <div style={{ fontSize: "1.1rem", fontWeight: 700, color: COLORS.dark, marginTop: 2, fontFamily: "'DM Mono', monospace" }}>
            {value}
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        background: "#fff",
        border: `1.5px dashed ${COLORS.border}`,
        borderRadius: 14,
        padding: "60px 30px",
        textAlign: "center",
        color: COLORS.gray,
      }}
    >
      <div style={{ fontSize: "2rem", marginBottom: 10 }}>◇ ◇ ◇</div>
      <div style={{ fontWeight: 600, color: COLORS.dark, marginBottom: 6 }}>
        Upload a dataset to begin
      </div>
      <div style={{ fontSize: "0.85rem", maxWidth: 380, margin: "0 auto" }}>
        Each row should be a sample (e.g. accession, treatment, line) and each column a numeric trait.
        Choose K-Means, Hierarchical, or DBSCAN from the left panel.
      </div>
    </div>
  );
}

const selectStyle = {
  width: "100%",
  padding: "8px 10px",
  borderRadius: 8,
  border: `1.5px solid ${COLORS.border}`,
  fontSize: "0.85rem",
  fontFamily: "'DM Sans', sans-serif",
  background: "#fff",
  color: COLORS.dark,
};
