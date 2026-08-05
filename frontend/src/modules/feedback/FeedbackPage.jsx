
import { useState } from "react";

/**
 * ─────────────────────────────────────────────────────────────────────────
 * GOOGLE FORM CONFIGURATION
 * ─────────────────────────────────────────────────────────────────────────
 * This form now submits directly to a Google Form's response endpoint —
 * no Apps Script webhook needed. Responses land straight in the Form's
 * linked Google Sheet (Form → Responses → ⋮ → "Select response destination").
 *
 * HOW TO SET THIS UP (5 minutes):
 *
 * 1. Create a Google Form with these fields (any order), one per question:
 *      Category, Name, Email, Module, Subject, Message  → Short answer / paragraph
 *      Rating                                            → Linear Scale 1–5,
 *        or Multiple Choice with options "1","2","3","4","5"
 *    Leave "Rating" NOT required, since the star widget below is optional.
 *
 * 2. Get the form's "formResponse" action URL:
 *      - Open your form → click "Send" → the link icon → copy the link
 *      - It looks like: https://docs.google.com/forms/d/e/1FAIpQLS.../viewform
 *      - Replace "viewform" at the end with "formResponse"
 *      - Paste it below as ACTION_URL
 *
 * 3. Get each field's entry ID:
 *      - Open the live form in a browser
 *      - Right-click each question → "Inspect"
 *      - Find the <input>/<textarea> and look for name="entry.XXXXXXXXX"
 *      - (Fastest way: fill out the form once with dummy data, submit it,
 *        then on the confirmation page click "Edit your response" — the
 *        URL bar will show all entry IDs pre-filled.)
 *      - Paste each entry ID below into ENTRY_IDS
 *
 * Until you fill these in, the form runs in "dev mode" — submissions are
 * logged to the console only, so you can build/test the UI before wiring
 * up the real Google Form.
 * ─────────────────────────────────────────────────────────────────────────
 */

const ACTION_URL = "https://docs.google.com/forms/d/e/YOUR_FORM_ID_HERE/formResponse";

const ENTRY_IDS = {
  category: "entry.000000001",
  name:     "entry.000000002",
  email:    "entry.000000003",
  module:   "entry.000000004",
  subject:  "entry.000000005",
  message:  "entry.000000006",
  rating:   "entry.000000007",
};

// True once you've replaced the placeholder action URL above.
const FORM_IS_READY = !ACTION_URL.includes("YOUR_FORM_ID_HERE");

// ── Constants ─────────────────────────────────────────────────────────────

const CATEGORIES = [
  {
    id:    "bug",
    icon:  "🐛",
    label: "Bug report",
    desc:  "Something is broken",
    color: "#D55E00",
    bg:    "#FFF3EC",
    border:"#F5B98A",
  },
  {
    id:    "feature",
    icon:  "💡",
    label: "Feature request",
    desc:  "New capability idea",
    color: "#0072B2",
    bg:    "#EAF5FF",
    border:"#93CAEC",
  },
  {
    id:    "general",
    icon:  "💬",
    label: "General feedback",
    desc:  "Anything else",
    color: "#2D9E5F",
    bg:    "#EAF8F0",
    border:"#8FDAB7",
  },
];

const MODULES = [
  "Correlation Analysis",
  "Two-Variable Correlation",
  "PCA",
  "Regression",
  "ANOVA Suite",
  "Seed Germination Analysis",
  "PEG Calculator",
  "PTGprimerDesigner",
  "BioSafe Primer",
  "IARI Weather Data",
  "Blog / Knowledge Hub",
  "Homepage / General",
  "Other",
];

const MAX_CHARS = 2000;

// ── Small helpers ─────────────────────────────────────────────────────────

function SectionLabel({ children }) {
  return (
    <p style={{
      margin: "0 0 0.65rem",
      fontSize: "0.6rem",
      fontWeight: 700,
      color: "#AAAAAA",
      textTransform: "uppercase",
      letterSpacing: 1.3,
      fontFamily: "'DM Mono', monospace",
    }}>
      {children}
    </p>
  );
}

function Card({ children, style }) {
  return (
    <div style={{
      background: "#fff",
      borderRadius: 14,
      border: "1.5px solid #EBEBEB",
      padding: "1.25rem 1.35rem",
      marginBottom: "0.85rem",
      ...style,
    }}>
      {children}
    </div>
  );
}

function StarRating({ value, onChange }) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;

  const LABELS = ["", "Poor", "Fair", "Good", "Great", "Excellent"];

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
      <div style={{ display: "flex", gap: "0.25rem" }}>
        {[1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHovered(n)}
            onMouseLeave={() => setHovered(0)}
            title={LABELS[n]}
            style={{
              background: "none",
              border: "none",
              fontSize: "1.6rem",
              cursor: "pointer",
              color: n <= active ? "#E69F00" : "#DDDDDD",
              padding: "2px",
              lineHeight: 1,
              transition: "color 0.12s, transform 0.1s",
              transform: n <= active ? "scale(1.12)" : "scale(1)",
            }}
          >
            ★
          </button>
        ))}
      </div>
      {active > 0 && (
        <span style={{
          fontSize: "0.72rem",
          color: "#E69F00",
          fontWeight: 600,
          fontFamily: "'DM Mono', monospace",
          transition: "opacity 0.15s",
        }}>
          {LABELS[active]}
        </span>
      )}
    </div>
  );
}

// ── Success screen ────────────────────────────────────────────────────────

function SuccessScreen({ category, onReset }) {
  const cat = CATEGORIES.find(c => c.id === category);
  return (
    <div style={{
      background: "#fff",
      borderRadius: 16,
      border: "1.5px solid #EBEBEB",
      padding: "3.5rem 2rem",
      textAlign: "center",
    }}>
      <div style={{
        width: 72,
        height: 72,
        borderRadius: "50%",
        background: "#EAF8F0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "2rem",
        margin: "0 auto 1.25rem",
        border: "2px solid #B2DDB2",
      }}>
        ✓
      </div>
      <h2 style={{
        margin: "0 0 0.5rem",
        fontSize: "1.15rem",
        fontWeight: 700,
        color: "#1C1C1C",
        letterSpacing: "-0.01em",
      }}>
        Feedback received!
      </h2>
      <p style={{
        margin: "0 0 0.35rem",
        fontSize: "0.82rem",
        color: "#777",
        lineHeight: 1.7,
        maxWidth: 360,
        marginLeft: "auto",
        marginRight: "auto",
      }}>
        Thank you — your {cat?.label.toLowerCase()} has been logged. It directly shapes what gets improved in OpenBiology.
      </p>
      <p style={{
        margin: "0 0 1.75rem",
        fontSize: "0.72rem",
        color: "#AAAAAA",
        fontFamily: "'DM Mono', monospace",
      }}>
        Saved to the OpenBiology Google Form responses ✓
      </p>
      <button
        onClick={onReset}
        style={{
          padding: "0.55rem 1.4rem",
          borderRadius: 9,
          border: "1.5px solid #E0E0E0",
          background: "#FAFAFA",
          color: "#555",
          fontSize: "0.78rem",
          fontWeight: 600,
          cursor: "pointer",
          fontFamily: "'DM Sans', sans-serif",
        }}
      >
        Submit another
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────

export default function FeedbackPage() {
  const [category,  setCategory]  = useState("bug");
  const [name,      setName]      = useState("");
  const [email,     setEmail]     = useState("");
  const [module,    setModule]    = useState("");
  const [subject,   setSubject]   = useState("");
  const [message,   setMessage]   = useState("");
  const [rating,    setRating]    = useState(0);
  const [loading,   setLoading]   = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error,     setError]     = useState("");

  const canSubmit = subject.trim().length > 3 && message.trim().length > 5 && !loading;

  const handleSubmit = async () => {
    setError("");
    setLoading(true);

    const values = {
      category: CATEGORIES.find(c => c.id === category)?.label || category,
      name:     name.trim()    || "(anonymous)",
      email:    email.trim()   || "(not provided)",
      module:   module         || "(none selected)",
      subject:  subject.trim(),
      message:  message.trim(),
      // Sent as a bare number ("1".."5") so it matches a Google Form
      // Linear Scale (1 to 5) or Multiple Choice (1/2/3/4/5) question.
      // Leave blank if unrated — Forms will just record no answer,
      // as long as that question isn't marked "Required".
      rating:   rating > 0 ? String(rating) : "",
    };

    // ── Dev mode: Google Form not configured yet ───────────────────────────
    if (!FORM_IS_READY) {
      console.log("Feedback payload (Google Form not configured yet):", values);
      await new Promise(r => setTimeout(r, 700));
      setLoading(false);
      setSubmitted(true);
      return;
    }

    // ── Build the Google Form payload ───────────────────────────────────────
    // IMPORTANT: Google Forms' formResponse endpoint expects a standard
    // application/x-www-form-urlencoded body (the same thing a plain HTML
    // <form> would send) — NOT multipart/form-data. A FormData body sends
    // multipart, which Google's endpoint silently fails to parse: you get a
    // new row with a timestamp but every field blank. URLSearchParams sends
    // urlencoded automatically, which is what actually works here.
    const params = new URLSearchParams();
    Object.entries(ENTRY_IDS).forEach(([key, entryId]) => {
      params.append(entryId, values[key]);
    });

    try {
      // "no-cors" is required for a cross-origin POST to Forms without CORS
      // headers. We can't read the response, but the submission still lands
      // server-side as long as the entry IDs and action URL are correct.
      await fetch(ACTION_URL, {
        method:  "POST",
        mode:    "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body:    params.toString(),
      });
      setSubmitted(true);
    } catch (e) {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCategory("bug");
    setName(""); setEmail(""); setModule("");
    setSubject(""); setMessage(""); setRating(0);
    setError(""); setSubmitted(false);
  };

  // ── Shared input style ──────────────────────────────────────────────────
  const inp = {
    width: "100%",
    border: "1.5px solid #E8E8E8",
    borderRadius: 9,
    padding: "0.45rem 0.75rem",
    fontSize: "0.8rem",
    color: "#1C1C1C",
    background: "#FAFAFA",
    boxSizing: "border-box",
    outline: "none",
    fontFamily: "'DM Sans', sans-serif",
    transition: "border-color 0.15s",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#F7F7F5",
      fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
    }}>
      <link
        href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap"
        rel="stylesheet"
      />

      {/* ── Module header ──────────────────────────────────────────── */}
      <div style={{
        background: "linear-gradient(135deg, #1a3a1a, #2d6a2d)",
        padding: "1.1rem 2rem",
        display: "flex",
        alignItems: "center",
        gap: "0.85rem",
        boxShadow: "0 2px 12px rgba(0,0,0,0.12)",
      }}>
        <span style={{ fontSize: 22 }}>📬</span>
        <div>
          <h1 style={{
            margin: 0,
            color: "#fff",
            fontSize: "0.95rem",
            fontWeight: 700,
          }}>
            Feedback & Suggestions
          </h1>
          <p style={{
            margin: 0,
            color: "rgba(255,255,255,0.5)",
            fontSize: "0.65rem",
            fontFamily: "'DM Mono'",
          }}>
            Bug reports · Feature requests · General feedback
          </p>
        </div>
      </div>

      {/* ── Dev-mode banner ────────────────────────────────────────── */}
      {!FORM_IS_READY && (
        <div style={{
          maxWidth: 680, margin: "1rem auto 0", padding: "0 1.5rem",
        }}>
          <div style={{
            background: "#FFFBEA", border: "1.5px solid #F5E6A0",
            borderRadius: 10, padding: "0.65rem 1rem",
            fontSize: "0.72rem", color: "#7A6000", lineHeight: 1.6,
          }}>
            ⚠ Google Form not configured yet — submissions are logged to the
            browser console only. Set <code>ACTION_URL</code> and{" "}
            <code>ENTRY_IDS</code> at the top of this file to go live.
          </div>
        </div>
      )}

      {/* ── Body ───────────────────────────────────────────────────── */}
      <div style={{
        maxWidth: 680,
        margin: "0 auto",
        padding: "2rem 1.5rem 3.5rem",
      }}>

        {submitted ? (
          <SuccessScreen category={category} onReset={handleReset} />
        ) : (
          <>

            {/* 1. Category */}
            <Card>
              <SectionLabel>What type of feedback?</SectionLabel>
              <div style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: "0.6rem",
              }}>
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    style={{
                      padding: "0.85rem 0.5rem",
                      borderRadius: 11,
                      border: category === cat.id
                        ? `2px solid ${cat.border}`
                        : "1.5px solid #EBEBEB",
                      background: category === cat.id ? cat.bg : "#FAFAFA",
                      cursor: "pointer",
                      textAlign: "center",
                      transition: "all 0.15s",
                      boxShadow: category === cat.id
                        ? `0 2px 12px ${cat.color}18`
                        : "none",
                    }}
                  >
                    <div style={{ fontSize: "1.5rem", marginBottom: "0.35rem" }}>
                      {cat.icon}
                    </div>
                    <div style={{
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: category === cat.id ? cat.color : "#1C1C1C",
                      marginBottom: "0.15rem",
                    }}>
                      {cat.label}
                    </div>
                    <div style={{
                      fontSize: "0.63rem",
                      color: "#AAAAAA",
                      fontFamily: "'DM Mono', monospace",
                    }}>
                      {cat.desc}
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            {/* 2. Your details */}
            <Card>
              <SectionLabel>
                Your details{" "}
                <span style={{ color: "#CCCCCC", fontWeight: 400 }}>(optional)</span>
              </SectionLabel>
              <div style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.75rem",
              }}>
                <div>
                  <p style={{
                    margin: "0 0 0.3rem",
                    fontSize: "0.63rem",
                    color: "#AAAAAA",
                    fontFamily: "'DM Mono'",
                    textTransform: "uppercase",
                    letterSpacing: 1,
                  }}>
                    Name
                  </p>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Ramesh R"
                    style={inp}
                  />
                </div>
                <div>
                  <p style={{
                    margin: "0 0 0.3rem",
                    fontSize: "0.63rem",
                    color: "#AAAAAA",
                    fontFamily: "'DM Mono'",
                    textTransform: "uppercase",
                    letterSpacing: 1,
                  }}>
                    Email
                  </p>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    style={inp}
                  />
                </div>
              </div>
            </Card>

            {/* 3. Details */}
            <Card>
              <SectionLabel>Details</SectionLabel>

              {/* Module */}
              <div style={{ marginBottom: "0.75rem" }}>
                <p style={{
                  margin: "0 0 0.3rem",
                  fontSize: "0.63rem",
                  color: "#AAAAAA",
                  fontFamily: "'DM Mono'",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}>
                  Which module? (optional)
                </p>
                <select
                  value={module}
                  onChange={e => setModule(e.target.value)}
                  style={{ ...inp, cursor: "pointer" }}
                >
                  <option value="">— select if applicable —</option>
                  {MODULES.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Subject */}
              <div style={{ marginBottom: "0.75rem" }}>
                <p style={{
                  margin: "0 0 0.3rem",
                  fontSize: "0.63rem",
                  color: "#AAAAAA",
                  fontFamily: "'DM Mono'",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}>
                  Subject <span style={{ color: "#D55E00" }}>*</span>
                </p>
                <input
                  type="text"
                  value={subject}
                  onChange={e => setSubject(e.target.value)}
                  placeholder="Short summary of your feedback"
                  style={{
                    ...inp,
                    borderColor: subject.trim().length > 0 && subject.trim().length <= 3
                      ? "#F5A88A"
                      : "#E8E8E8",
                  }}
                />
              </div>

              {/* Message */}
              <div style={{ marginBottom: "0.75rem" }}>
                <p style={{
                  margin: "0 0 0.3rem",
                  fontSize: "0.63rem",
                  color: "#AAAAAA",
                  fontFamily: "'DM Mono'",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}>
                  Message <span style={{ color: "#D55E00" }}>*</span>
                </p>
                <textarea
                  value={message}
                  onChange={e => {
                    if (e.target.value.length <= MAX_CHARS) setMessage(e.target.value);
                  }}
                  placeholder="Describe the issue, idea, or suggestion in detail…"
                  rows={5}
                  style={{
                    ...inp,
                    resize: "vertical",
                    minHeight: 110,
                    lineHeight: 1.65,
                  }}
                />
                <div style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginTop: "0.25rem",
                }}>
                  <span style={{
                    fontSize: "0.6rem",
                    color: message.length > MAX_CHARS * 0.9 ? "#D55E00" : "#CCCCCC",
                    fontFamily: "'DM Mono', monospace",
                  }}>
                    {message.length} / {MAX_CHARS}
                  </span>
                </div>
              </div>

              {/* Rating */}
              <div>
                <p style={{
                  margin: "0 0 0.5rem",
                  fontSize: "0.63rem",
                  color: "#AAAAAA",
                  fontFamily: "'DM Mono'",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                }}>
                  Overall satisfaction (optional)
                </p>
                <StarRating value={rating} onChange={setRating} />
              </div>
            </Card>

            {/* Error bar */}
            {error && (
              <div style={{
                background: "#FFF0F0",
                border: "1.5px solid #FFCCCC",
                borderRadius: 10,
                padding: "0.65rem 1rem",
                color: "#C0392B",
                fontSize: "0.75rem",
                marginBottom: "0.85rem",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}>
                ❌ {error}
              </div>
            )}

            {/* Submit row */}
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.85rem",
            }}>
              <p style={{
                margin: 0,
                fontSize: "0.65rem",
                color: "#BBBBBB",
                fontFamily: "'DM Mono', monospace",
                display: "flex",
                alignItems: "center",
                gap: "0.3rem",
              }}>
                🔒 Submitted via Google Forms — never shared
              </p>

              <button
                onClick={handleSubmit}
                disabled={!canSubmit}
                style={{
                  padding: "0.65rem 1.75rem",
                  borderRadius: 10,
                  border: "none",
                  background: canSubmit
                    ? "linear-gradient(135deg, #1a3a1a, #2d6a2d)"
                    : "#DDDDDD",
                  color: canSubmit ? "#fff" : "#AAAAAA",
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  cursor: canSubmit ? "pointer" : "not-allowed",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  transition: "all 0.18s",
                  boxShadow: canSubmit
                    ? "0 3px 12px rgba(26,58,26,0.25)"
                    : "none",
                  letterSpacing: 0.3,
                }}
              >
                {loading ? (
                  <>
                    <span style={{
                      width: 14,
                      height: 14,
                      border: "2px solid rgba(255,255,255,0.35)",
                      borderTop: "2px solid #fff",
                      borderRadius: "50%",
                      display: "inline-block",
                      animation: "ob-spin 0.7s linear infinite",
                    }} />
                    Sending…
                  </>
                ) : (
                  <>📨 Send feedback</>
                )}
              </button>
            </div>

            {/* Spinner keyframe */}
            <style>{`
              @keyframes ob-spin {
                to { transform: rotate(360deg); }
              }
            `}</style>
          </>
        )}
      </div>
    </div>
  );
}
