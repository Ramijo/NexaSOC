import { useState, useEffect, useRef, useCallback } from "react";
import { Shield, AlertTriangle, Search, Send, Bot, Activity, FileText, Bell, X, BarChart3, Zap, Globe, RefreshCw, XCircle, Menu, Minimize2, Maximize2 } from "lucide-react";
import { C, font, fontUI } from "./utils/constants";
import { SeverityBadge } from "./components/SeverityBadge";

// ── CONFIG ─────────────────────────────────────────────────────
// The backend API gateway handles all connections to ES, TheHive, MISP, Cortex
const API_BASE = window.location.hostname === "localhost"
  ? "http://localhost:4000"
  : `http://${window.location.hostname}:4000`;

// ── LIVE DATA HOOK ────────────────────────────────────────────
function useSOCData() {
  const [alerts, setAlerts] = useState([]);
  const [cases, setCases] = useState([]);
  const [iocs, setIOCs] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState({});
  const [aiReports, setAiReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});

  const fetchAll = useCallback(async () => {
    const errs = {};

    // Fetch Wazuh alerts from Elasticsearch
    try {
      const r = await fetch(`${API_BASE}/api/alerts?size=50`);
      const data = await r.json();
      setAlerts(data.alerts || []);
    } catch (e) { errs.alerts = e.message; }

    // Fetch alert stats
    try {
      const r = await fetch(`${API_BASE}/api/alerts/stats`);
      const data = await r.json();
      setStats(data);
    } catch (e) { errs.stats = e.message; }

    // Fetch TheHive cases
    try {
      const r = await fetch(`${API_BASE}/api/cases?limit=50`);
      const data = await r.json();
      setCases(data.cases || []);
    } catch (e) { errs.cases = e.message; }

    // Fetch MISP IOCs
    try {
      const r = await fetch(`${API_BASE}/api/iocs?limit=50`);
      const data = await r.json();
      setIOCs(data.iocs || []);
    } catch (e) { errs.iocs = e.message; }

    // Fetch Cortex analyses
    try {
      const r = await fetch(`${API_BASE}/api/analyses?limit=50`);
      const data = await r.json();
      setAnalyses(data.analyses || []);
    } catch (e) { errs.analyses = e.message; }

    // Fetch service health
    try {
      const r = await fetch(`${API_BASE}/api/health`);
      const data = await r.json();
      setHealth(data);
    } catch (e) { errs.health = e.message; }

    // Fetch AI Reports
    try {
      const r = await fetch(`${API_BASE}/api/ai-reports`);
      const data = await r.json();
      setAiReports(data.reports || []);
    } catch (e) { errs.aiReports = e.message; }

    setErrors(errs);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, [fetchAll]);

  const handleManualRefresh = useCallback(() => {
    setLoading(true);
    fetchAll();
  }, [fetchAll]);

  return { alerts, cases, iocs, analyses, stats, health, aiReports, loading, errors, refresh: handleManualRefresh };
}

// ── STYLES ──────────────────────────────────────────────────────
// Fonts and colors imported from ./utils/constants

// ── UTILITY COMPONENTS ──────────────────────────────────────────
function FormattedMarkdown({ text }) {
  if (typeof text !== "string") {
    return <div style={{ fontSize: 12, color: C.text, whiteSpace: "pre-wrap", fontFamily: font }}>{JSON.stringify(text, null, 2)}</div>;
  }
  
  const parseMarkdown = (str) => {
    // Escape HTML
    let html = str.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    
    // Replace newlines with <br/>
    html = html.replace(/\n/g, "<br/>");
    
    // Format Bold as Headers (handles newlines inside tags too)
    html = html.replace(/\*\*([\s\S]*?)\*\*/g, `<div style="margin-top: 16px; margin-bottom: 6px; display: flex; align-items: center; gap: 8px;"><div style="width: 4px; height: 14px; background: ${C.blue}; border-radius: 2px;"></div><strong style="color: #fff; font-size: 13px; font-weight: 700; letter-spacing: 0.02em;">$1</strong></div>`);
    
    // Remove pipes as the bold headers act as separators
    html = html.replace(/\|/g, ''); 
    
    // Inline Code
    html = html.replace(/`([\s\S]*?)`/g, `<code style="background: ${C.bg}; padding: 2px 4px; border-radius: 4px; color: ${C.accent}; font-family: ${font}; font-size: 11.5px; word-break: break-all;">$1</code>`);
    
    return { __html: `<div style="margin-top: -16px;">${html}</div>` };
  };

  return (
    <div 
      style={{ fontSize: 12.5, color: C.textDim, lineHeight: 1.6, background: C.bgCard, padding: "16px 20px", borderRadius: 10, border: `1px solid ${C.borderLight}`, wordBreak: "break-word", overflowWrap: "anywhere" }}
      dangerouslySetInnerHTML={parseMarkdown(text)}
    />
  );
}

function ObjectTable({ data }) {
  if (typeof data !== "object" || data === null) {
    if (typeof data === "boolean") return <span style={{ color: C.orange, fontWeight: 600 }}>{String(data)}</span>;
    if (typeof data === "number") return <span style={{ color: C.cyan }}>{data}</span>;
    if (typeof data === "string" && data.toLowerCase() === "malicious") {
      return <span style={{ background: C.redDim, color: C.red, padding: "2px 8px", borderRadius: 4, fontWeight: 700, fontSize: 10, textTransform: "uppercase", letterSpacing: "0.05em", border: `1px solid ${C.red}55` }}>{data}</span>;
    }
    return <span style={{ color: C.text, wordBreak: "break-word" }}>{String(data)}</span>;
  }
  
  if (Array.isArray(data)) {
    if (data.length === 0) return <span style={{ color: C.textDim, fontStyle: "italic" }}>[]</span>;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
        {data.map((item, i) => (
          <div key={i} style={{ borderLeft: `2px solid ${C.border}`, paddingLeft: 12, position: "relative" }}>
            <div style={{ position: "absolute", left: -4, top: 6, width: 6, height: 6, borderRadius: "50%", background: C.border }} />
            <ObjectTable data={item} />
          </div>
        ))}
      </div>
    );
  }
  
  const entries = Object.entries(data);
  if (entries.length === 0) return <span style={{ color: C.textDim, fontStyle: "italic" }}>{"{}"}</span>;
  
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%", fontSize: 11, fontFamily: font }}>
      {entries.map(([key, val]) => {
        const isObj = typeof val === "object" && val !== null && Object.keys(val).length > 0;
        return (
          <div key={key} style={{ display: "flex", flexDirection: isObj ? "column" : "row", gap: isObj ? 6 : 16, borderBottom: isObj ? "none" : `1px solid ${C.border}33`, paddingBottom: isObj ? 0 : 6 }}>
            <div style={{ color: C.textDim, fontWeight: 600, minWidth: 140, flexShrink: 0 }}>{key}</div>
            <div style={{ flex: 1, minWidth: 0, paddingLeft: isObj ? 14 : 0, borderLeft: isObj ? `1px solid ${C.border}55` : "none" }}>
              <ObjectTable data={val} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// SeverityBadge moved to src/components/SeverityBadge.jsx
function StatusDot({ status }) {
  const colors = { new: C.red, investigating: C.orange, "In Progress": C.orange, Open: C.red, resolved: C.accent, Closed: C.accent };
  const c = colors[status] || C.textDim;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: c, fontFamily: font }}>
      <span style={{ width: 7, height: 7, borderRadius: "50%", background: c, boxShadow: `0 0 6px ${c}88`, animation: status === "new" || status === "Open" ? "pulse-dot 2s infinite" : "none" }} />
      {status}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, sub, color = C.accent }) {
  return (
    <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 10, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 8, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, ${color}, transparent)` }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ color: C.textDim, fontSize: 11, fontFamily: fontUI, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</span>
        <Icon size={16} color={color} strokeWidth={1.5} />
      </div>
      <div style={{ fontSize: 28, fontWeight: 700, fontFamily: font, color: C.text, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.textDim, fontFamily: fontUI }}>{sub}</div>}
    </div>
  );
}

function TimeAgo({ ts }) {
  const d = new Date(ts);
  const mins = Math.floor((Date.now() - d) / 60000);
  const txt = mins < 1 ? "just now" : mins < 60 ? `${mins}m ago` : `${Math.floor(mins / 60)}h ago`;
  return <span style={{ color: C.textDim, fontSize: 10, fontFamily: font }}>{txt}</span>;
}

// ── ALERT LEVEL BAR ─────────────────────────────────────────────
function LevelBar({ level }) {
  const max = 15;
  const pct = (level / max) * 100;
  const color = level >= 12 ? C.red : level >= 8 ? C.orange : level >= 5 ? C.yellow : C.accent;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ fontSize: 11, fontFamily: font, color, fontWeight: 700, minWidth: 18 }}>{level}</span>
      <div style={{ flex: 1, height: 4, background: C.border, borderRadius: 2, overflow: "hidden", minWidth: 40 }}>
        <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 2, boxShadow: `0 0 6px ${color}66` }} />
      </div>
    </div>
  );
}

// ── CHATBOT COMPONENT ───────────────────────────────────────────
function ChatBot({ alerts, cases, iocs, analyses }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Welcome to **NexaSOC AI Assistant**. I can help you investigate alerts, analyze IOCs, search cases, and provide threat intelligence summaries.\n\nTry asking:\n• \"Summarize today's critical alerts\"\n• \"What do we know about 185.220.101.34?\"\n• \"Show open cases\"\n• \"Analyze the latest threats\"" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const chatEnd = useRef(null);

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const buildContext = () => {
    return `You are NexaSOC AI Assistant, a Security Operations Center AI analyst. You help SOC analysts investigate threats, triage alerts, and make decisions.

CURRENT SOC DATA:

ACTIVE ALERTS (${alerts.length} total):
${alerts.map(a => `- [${a.id}] Level ${a.level} | ${a.rule} | Source: ${a.src_ip} | Agent: ${a.agent} | Status: ${a.status} | ${a.description}`).join("\n")}

THEHIVE CASES (${cases.length} total):
${cases.map(c => `- [${c.id}] ${c.title} | Severity: ${c.severity} | Status: ${c.status} | Tasks: ${c.tasks} | Observables: ${c.observables}`).join("\n")}

MISP IOCs (${iocs.length} total):
${iocs.map(i => `- ${i.value} (${i.type}) | Threat: ${i.threat_level} | Tags: ${i.tags.join(", ")} | Event: ${i.event}`).join("\n")}

CORTEX ANALYSES (${analyses.length} total):
${analyses.map(a => `- [${a.id}] ${a.analyzer} → ${a.target} | ${a.status} | ${a.result}`).join("\n")}

SOC INFRASTRUCTURE:
- Wazuh Manager: 192.168.24.131 (alerts source)
- Elasticsearch: 192.168.24.131:9200 (log storage)
- TheHive: 192.168.24.1:9000 (case management)
- Cortex: 192.168.24.1:9001 (analysis engine)
- MISP: 192.168.24.1:8443 (threat intel)
- n8n: 192.168.24.1:5678 (automation)

Respond concisely as a SOC analyst would. Use markdown formatting for clarity. Reference specific alert IDs, case IDs, and IOC values when relevant. Provide actionable recommendations.`;
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role: "user", content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const history = messages.filter(m => m.role !== "system").map(m => ({ role: m.role, content: m.content }));
      const response = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: buildContext(),
          messages: [...history, userMsg],
        }),
      });
      const data = await response.json();
      const text = data.content?.map(b => b.text || "").join("") || "I couldn't process that request. Please try again.";
      setMessages(prev => [...prev, { role: "assistant", content: text }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: "assistant", content: `**Error:** Could not reach AI backend.\n\n\`${err.message}\`\n\nMake sure the API is accessible.` }]);
    }
    setLoading(false);
  };

  const renderMarkdown = (text) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong style="color:#00e5a0">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, `<code style="background:#1a2435;padding:1px 5px;border-radius:3px;font-size:11px;font-family:${font}">$1</code>`)
      .replace(/^• /gm, '<span style="color:#00e5a0;margin-right:4px">›</span>')
      .replace(/\n/g, "<br/>");
  };

  const chatHeight = expanded ? "calc(100vh - 120px)" : 420;

  return (
    <div style={{ background: C.chatBg, border: `1px solid ${C.border}`, borderRadius: 12, display: "flex", flexDirection: "column", height: chatHeight, transition: "height 0.3s ease", position: expanded ? "fixed" : "relative", top: expanded ? 10 : "auto", left: expanded ? 10 : "auto", right: expanded ? 10 : "auto", bottom: expanded ? 10 : "auto", zIndex: expanded ? 1000 : 1 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderBottom: `1px solid ${C.border}`, background: C.bgCard, borderRadius: "12px 12px 0 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: C.accentDim, display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.accent}44` }}>
            <Bot size={16} color={C.accent} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: C.text, fontFamily: fontUI }}>NexaSOC AI</div>
            <div style={{ fontSize: 10, color: C.accent, fontFamily: font, display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 5, height: 5, borderRadius: "50%", background: C.accent, boxShadow: `0 0 6px ${C.accent}` }} />
              Online
            </div>
          </div>
        </div>
        <button onClick={() => setExpanded(!expanded)} style={{ background: "none", border: "none", cursor: "pointer", color: C.textDim, padding: 4 }}>
          {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        {messages.map((msg, i) => (
          <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", gap: 8 }}>
            {msg.role === "assistant" && (
              <div style={{ width: 24, height: 24, borderRadius: 6, background: C.accentDim, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 }}>
                <Bot size={12} color={C.accent} />
              </div>
            )}
            <div style={{
              maxWidth: "82%", padding: "10px 14px", borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px",
              background: msg.role === "user" ? C.chatUser : C.chatBot,
              border: `1px solid ${msg.role === "user" ? C.blue + "33" : C.accent + "22"}`,
              fontSize: 12, lineHeight: 1.6, color: C.text, fontFamily: fontUI,
            }} dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ width: 24, height: 24, borderRadius: 6, background: C.accentDim, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Bot size={12} color={C.accent} />
            </div>
            <div style={{ padding: "10px 14px", background: C.chatBot, border: `1px solid ${C.accent}22`, borderRadius: "12px 12px 12px 2px", display: "flex", gap: 4 }}>
              {[0, 1, 2].map(i => (
                <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: C.accent, opacity: 0.5, animation: `bounce-dot 1.2s ${i * 0.2}s infinite` }} />
              ))}
            </div>
          </div>
        )}
        <div ref={chatEnd} />
      </div>

      {/* Input */}
      <div style={{ padding: "12px 16px", borderTop: `1px solid ${C.border}`, display: "flex", gap: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder="Ask about alerts, IOCs, cases..."
          style={{ flex: 1, background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 14px", color: C.text, fontSize: 12, fontFamily: fontUI, outline: "none" }}
        />
        <button
          onClick={sendMessage}
          disabled={loading || !input.trim()}
          style={{ background: C.accent, border: "none", borderRadius: 8, width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", opacity: loading || !input.trim() ? 0.4 : 1, transition: "opacity 0.2s" }}
        >
          <Send size={16} color={C.bg} />
        </button>
      </div>
    </div>
  );
}

// ── RISK CHARTS COMPONENT ─────────────────────────────────────────
function RiskCharts({ alerts }) {
  const [selectedSource, setSelectedSource] = useState(null);
  const critical = alerts.filter(a => a.level >= 12).length;
  const high = alerts.filter(a => a.level >= 8 && a.level < 12).length;
  const medium = alerts.filter(a => a.level >= 5 && a.level < 8).length;
  const low = alerts.filter(a => a.level < 5).length;
  const total = alerts.length || 1;

  const r = 54;
  const c = 2 * Math.PI * r;
  
  const slices = [
    { label: 'LOW', count: low, color: C.accent },
    { label: 'MEDIUM', count: medium, color: C.yellow },
    { label: 'HIGH', count: high, color: C.orange },
    { label: 'CRITICAL', count: critical, color: C.red }
  ];
  
  let currentOffset = 0;

  const scores = {};
  alerts.forEach(a => {
    const key = (a.src_ip && a.src_ip !== 'N/A' && a.src_ip !== 'unknown') ? a.src_ip : (a.agent && a.agent !== 'unknown' ? a.agent : 'Unknown');
    if (!scores[key]) scores[key] = { count: 0, score: 0 };
    scores[key].count += 1;
    scores[key].score += a.level;
  });
  
  const topSources = Object.entries(scores)
    .map(([name, data]) => ({ name, score: data.score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
    
  const maxScore = topSources.length > 0 ? topSources[0].score : 1;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: 16 }}>
      {/* Risk Distribution */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, padding: "20px 24px" }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 28, letterSpacing: "-0.2px" }}>Risk Distribution</h3>
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ position: "relative", width: 140, height: 140 }}>
            <svg width="140" height="140" viewBox="0 0 140 140" style={{ transform: "rotate(-90deg)" }}>
              <circle cx="70" cy="70" r={r} fill="none" stroke={C.border} strokeWidth="18" />
              {slices.map(slice => {
                const dash = (slice.count / total) * c;
                const offset = -currentOffset;
                if (slice.count > 0) currentOffset += dash;
                return slice.count > 0 ? (
                  <circle
                    key={slice.label}
                    cx="70" cy="70" r={r}
                    fill="none" stroke={slice.color}
                    strokeWidth="18"
                    strokeDasharray={`${dash} ${c}`}
                    strokeDashoffset={offset}
                    style={{ transition: "all 0.5s ease" }}
                  />
                ) : null;
              })}
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: 26, fontWeight: 800, fontFamily: font, letterSpacing: "-0.5px" }}>{alerts.length}</span>
              <span style={{ fontSize: 9, color: C.textDim, textTransform: "uppercase", letterSpacing: "1px", fontFamily: fontUI }}>Alerts</span>
            </div>
          </div>
          
          <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
            {slices.map(s => (
              <div key={s.label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: s.color }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: C.textDim, letterSpacing: "0.5px" }}>{s.label}</span>
                </div>
                <span style={{ fontSize: 13, fontFamily: font, fontWeight: 700, color: C.text }}>{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Top Riskiest Sources */}
      <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, padding: "20px 24px" }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 4, letterSpacing: "-0.2px" }}>Top 10 Riskiest Sources</h3>
        <p style={{ fontSize: 11, color: C.textDim, marginBottom: 20 }}>Sorted by cumulative risk score</p>
        
        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
          {topSources.map((source, i) => {
            const pct = (source.score / maxScore) * 100;
            const color = i === 0 ? C.red : i < 3 ? C.orange : C.yellow;
            return (
              <div 
                key={source.name} 
                onClick={() => setSelectedSource(source.name)}
                style={{ display: "flex", alignItems: "center", gap: 16, cursor: "pointer", padding: "4px 8px", margin: "-4px -8px", borderRadius: 6, transition: "background 0.15s" }}
                onMouseOver={(e) => e.currentTarget.style.background = C.bgCardHover} 
                onMouseOut={(e) => e.currentTarget.style.background = "transparent"}
              >
                <span style={{ fontSize: 11, fontFamily: font, width: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: C.textDim }}>{source.name}</span>
                <div style={{ flex: 1, height: 10, background: C.borderLight, borderRadius: 5, overflow: "hidden" }}>
                  <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 5, boxShadow: `0 0 8px ${color}44` }} />
                </div>
                <span style={{ fontSize: 11, fontFamily: font, fontWeight: 600, color: color, width: 36, textAlign: "right" }}>{source.score}</span>
              </div>
            );
          })}
          {topSources.length === 0 && <div style={{ fontSize: 12, color: C.textDim, fontStyle: "italic", padding: "10px 0" }}>No data available</div>}
        </div>
      </div>

      {/* Selected Source Modal */}
      {selectedSource && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", background: `${C.bg}dd` }} onClick={() => setSelectedSource(null)}>
          <div style={{ width: 550, maxHeight: "80vh", background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, display: "flex", flexDirection: "column", boxShadow: `0 10px 40px ${C.bg}cc` }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Shield size={18} color={C.accent} />
                <h3 style={{ fontSize: 15, fontWeight: 700 }}>Alerts for <span style={{ fontFamily: font, color: C.cyan }}>{selectedSource}</span></h3>
              </div>
              <button onClick={() => setSelectedSource(null)} style={{ background: "none", border: "none", cursor: "pointer", color: C.textDim }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 20, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
              {alerts.filter(a => {
                const key = (a.src_ip && a.src_ip !== 'N/A' && a.src_ip !== 'unknown') ? a.src_ip : (a.agent && a.agent !== 'unknown' ? a.agent : 'Unknown');
                return key === selectedSource;
              }).map((alert, idx) => (
                <div key={alert.id || idx} style={{ padding: 14, background: C.bg, border: `1px solid ${C.borderLight}`, borderRadius: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                    <LevelBar level={alert.level} />
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{alert.rule}</span>
                  </div>
                  {alert.description && (
                    <div style={{ fontSize: 11.5, color: C.textDim, lineHeight: 1.5, marginBottom: 8 }}>{alert.description}</div>
                  )}
                  <div style={{ fontSize: 10, color: C.textMuted, fontFamily: font }}>{new Date(alert.timestamp).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── MAIN DASHBOARD ──────────────────────────────────────────────
function DashboardArea({ onLogout }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [jobReport, setJobReport] = useState(null);
  const [jobReportLoading, setJobReportLoading] = useState(false);
  const [reportView, setReportView] = useState("table");
  // Filtering and sorting states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertFilters, setAlertFilters] = useState({ severity: "all", sort: "newest", agent: "all" });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [now, setNow] = useState(new Date());
  const { alerts, cases, iocs, analyses, stats, health, aiReports, loading, errors, refresh } = useSOCData();

  const [toast, setToast] = useState(null);
  const prevAiReportsLen = useRef(0);
  const hasInitialFetched = useRef(false);

  useEffect(() => {
    if (!loading) hasInitialFetched.current = true;
  }, [loading]);

  useEffect(() => {
    if (hasInitialFetched.current && aiReports.length > prevAiReportsLen.current) {
      setToast("New AI Report available!");
      setTimeout(() => setToast(null), 6000);
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } catch (e) {}
    }
    prevAiReportsLen.current = aiReports.length;
  }, [aiReports.length]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setSelectedAlert(null);
        setSelectedJob(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const loadJobReport = async (job) => {
    setSelectedJob(job);
    setJobReportLoading(true);
    setJobReport(null);
    try {
      const r = await fetch(`${API_BASE}/api/analyses/${job.id}/report`);
      const data = await r.json();
      setJobReport(data);
    } catch (err) {
      setJobReport({ error: err.message });
    }
    setJobReportLoading(false);
  };

  const uniqueAgents = Array.from(new Set(alerts.map(a => a.agent).filter(Boolean)));

  const filteredAlerts = alerts.filter(a => {
    if (searchQuery && !a.rule?.toLowerCase().includes(searchQuery.toLowerCase()) && !a.src_ip?.includes(searchQuery) && !a.agent?.toLowerCase().includes(searchQuery.toLowerCase()) && !a.description?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (alertFilters.severity !== "all") {
      if (alertFilters.severity === "critical" && a.level < 12) return false;
      if (alertFilters.severity === "high" && (a.level < 8 || a.level >= 12)) return false;
      if (alertFilters.severity === "medium" && (a.level < 4 || a.level >= 8)) return false;
      if (alertFilters.severity === "low" && a.level >= 4) return false;
    }
    if (alertFilters.agent !== "all" && a.agent !== alertFilters.agent) return false;
    return true;
  }).sort((a, b) => {
    if (alertFilters.sort === "newest") return new Date(b.timestamp) - new Date(a.timestamp);
    if (alertFilters.sort === "oldest") return new Date(a.timestamp) - new Date(b.timestamp);
    return 0;
  });

  const filteredCases = cases.filter(c =>
    !searchQuery || c.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.assignee?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.tags && c.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  const filteredIOCs = iocs.filter(ioc =>
    !searchQuery || ioc.type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ioc.value?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (ioc.tags && ioc.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())))
  );

  // Global critical count for header notification badge
  const criticalCount = alerts.filter(a => a.level >= 12).length;
  const highCount = alerts.filter(a => a.level >= 8 && a.level < 12).length;
  const openCases = cases.filter(c => c.status !== "Closed" && c.status !== "resolved").length;

  // Sidebar navigation configuration
  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "alerts", label: "Alerts", icon: AlertTriangle },
    { id: "cases", label: "Cases", icon: FileText },
    { id: "intel", label: "Threat Intel", icon: Globe },
    { id: "analysis", label: "Analysis", icon: Zap },
  ];

  const getSuggestions = () => {
    if (!searchQuery || searchQuery.length < 2) return [];
    const q = searchQuery.toLowerCase();
    const map = new Map();
    alerts.forEach(a => {
      if (a.src_ip?.toLowerCase().includes(q)) map.set(a.src_ip, "IP");
      if (a.rule?.toLowerCase().includes(q)) map.set(a.rule, "Rule");
    });
    iocs.forEach(ioc => {
      if (ioc.value?.toLowerCase().includes(q)) map.set(ioc.value, "IOC");
    });
    cases.forEach(c => {
      if (c.title?.toLowerCase().includes(q)) map.set(c.title, "Case");
    });
    return Array.from(map.entries()).map(([val, type]) => ({ value: val, type })).slice(0, 8);
  };

  return (
    <div style={{ background: C.bg, minHeight: "100vh", color: C.text, fontFamily: fontUI }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&family=Rajdhani:wght@500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: ${C.bg}; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: ${C.borderLight}; }
        @keyframes pulse-dot { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        @keyframes bounce-dot { 0%, 80%, 100% { transform: translateY(0); } 40% { transform: translateY(-6px); } }
        @keyframes scan-line { 0% { top: -2px; } 100% { top: 100%; } }
        @keyframes slide-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .alert-row:hover { background: ${C.bgCardHover} !important; }
        .tab-btn:hover { background: ${C.bgCardHover} !important; }
        input::placeholder { color: ${C.textMuted}; }
        input:focus { border-color: ${C.accent}55 !important; }
      `}</style>

      {/* ── HEADER ───────────────────────────────────── */}
      <header style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", padding: "12px 24px", borderBottom: `1px solid ${C.border}`, background: C.bgCard }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, justifySelf: "start" }}>
          <div onClick={() => setActiveTab("overview")} style={{ display: "flex", alignItems: "center", cursor: "pointer", transition: "opacity 0.2s", flexShrink: 0 }} onMouseOver={e => e.currentTarget.style.opacity = 0.8} onMouseOut={e => e.currentTarget.style.opacity = 1}>
          {/* Text Only Logo */}
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", whiteSpace: "nowrap" }}>
            <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.02em", fontFamily: "'Rajdhani', sans-serif", lineHeight: 1 }}>
              <span style={{ color: "#ffffff" }}>Nexa</span>
              <span style={{ color: "#1DE9B6" }}>SOC</span>
            </div>
            <div style={{ fontSize: 8.5, color: "#1DE9B6", fontFamily: font, letterSpacing: "0.25em", textTransform: "uppercase", fontWeight: 600, marginTop: 4, opacity: 0.8 }}>SECURITY OPERATIONS CENTER</div>
          </div>
          </div>
        </div>

        <div style={{ position: "relative", justifySelf: "center", zIndex: 10 }}>
            <Search size={14} color={C.textDim} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Search alerts, IPs, rules..."
              style={{ background: C.bg, border: `1px solid ${searchFocused ? C.accent : C.border}`, borderRadius: 8, padding: "8px 12px 8px 32px", color: C.text, fontSize: 12, fontFamily: fontUI, width: searchFocused ? 800 : 400, outline: "none", transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)", boxShadow: searchFocused ? `0 0 0 1px ${C.accentDim}` : "none" }}
            />
            {searchFocused && searchQuery.length >= 2 && (
              <div style={{ position: "absolute", top: "100%", left: 0, right: 0, marginTop: 8, background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 8, zIndex: 100, overflow: "hidden", boxShadow: `0 10px 30px ${C.bg}aa` }}>
                {(() => {
                  const sugs = getSuggestions();
                  if (sugs.length === 0) return <div style={{ padding: 12, fontSize: 12, color: C.textDim, fontFamily: font }}>No suggestions found.</div>;
                  return sugs.map((s, i) => (
                    <div 
                      key={i} 
                      onMouseDown={(e) => { e.preventDefault(); setSearchQuery(s.value); setSearchFocused(false); }}
                      style={{ padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", borderBottom: i < sugs.length - 1 ? `1px solid ${C.border}` : "none" }}
                      onMouseOver={e => e.currentTarget.style.background = C.bgCardHover}
                      onMouseOut={e => e.currentTarget.style.background = "transparent"}
                    >
                      <span style={{ fontSize: 12, color: C.text, fontFamily: font }}>{s.value}</span>
                      <span style={{ fontSize: 10, color: C.textDim, fontFamily: fontUI, background: C.bg, padding: "2px 6px", borderRadius: 4 }}>{s.type}</span>
                    </div>
                  ));
                })()}
              </div>
            )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16, justifySelf: "end" }}>
          <div 
            onClick={() => setNotificationsOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", background: aiReports.length > 0 ? C.blueDim : C.bg, border: `1px solid ${aiReports.length > 0 ? C.blue : C.border}`, borderRadius: 8, cursor: "pointer", transition: "all 0.2s" }}
            onMouseOver={(e) => e.currentTarget.style.background = C.blueDim}
            onMouseOut={(e) => e.currentTarget.style.background = aiReports.length > 0 ? C.blueDim : C.bg}
          >
            <Bot size={14} color={aiReports.length > 0 ? C.blue : C.textDim} />
            <span style={{ fontSize: 12, fontFamily: font, fontWeight: 700, color: aiReports.length > 0 ? C.blue : C.textDim }}>{aiReports.length}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", background: C.redDim, border: `1px solid ${C.red}33`, borderRadius: 8 }}>
            <Bell size={14} color={C.red} />
            <span style={{ fontSize: 12, fontFamily: font, fontWeight: 700, color: C.red }}>{criticalCount}</span>
          </div>
          <div style={{ fontSize: 11, fontFamily: font, color: C.textDim }}>
            {now.toLocaleTimeString("en-US", { hour12: false })}
          </div>
        </div>
      </header>

      {/* ── BODY ─────────────────────────────────────── */}
      <div style={{ display: "flex", height: "calc(100vh - 57px)", overflow: "hidden" }}>

        {/* Sidebar Container */}
        <div style={{ width: sidebarOpen ? 200 : 0, minWidth: 0, transition: "width 0.25s cubic-bezier(0.4, 0, 0.2, 1)", overflow: "hidden", background: C.bgCard, borderRight: sidebarOpen ? `1px solid ${C.border}` : "none", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          <nav style={{ width: 200, flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 2, overflowY: "auto", overflowX: "hidden" }}>
          {tabs.map(tab => (
            <button
              key={tab.id}
              className="tab-btn"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, border: "none", cursor: "pointer",
                background: activeTab === tab.id ? C.accentDim : "transparent",
                color: activeTab === tab.id ? C.accent : C.textDim,
                fontFamily: fontUI, fontSize: 12.5, fontWeight: 500, textAlign: "left", transition: "all 0.15s",
              }}
            >
              <tab.icon size={16} strokeWidth={activeTab === tab.id ? 2 : 1.5} />
              {tab.label}
            </button>
          ))}

          <div style={{ flex: 1 }} />

          {/* Service status */}
          <div style={{ padding: "12px 8px", borderTop: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 9, color: C.textMuted, fontFamily: font, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Services</div>
            {[
              { name: "Wazuh", key: "elasticsearch" },
              { name: "TheHive", key: "thehive" },
              { name: "MISP", key: "misp" },
              { name: "Cortex", key: "cortex" },
            ].map(s => {
              const val = health[s.key];
              const online = val === "online" || val === "configured";
              const unconfigured = val === "not_configured";
              return (
                <div key={s.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "3px 0" }}>
                  <span style={{ fontSize: 10.5, color: C.textDim, fontFamily: font }}>{s.name}</span>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: online ? C.accent : unconfigured ? C.yellow : C.red, boxShadow: `0 0 4px ${online ? C.accent : unconfigured ? C.yellow : C.red}66` }} />
                </div>
              );
            })}
            <button onClick={refresh} style={{ marginTop: 8, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "5px 0", background: "transparent", border: `1px solid ${C.border}`, borderRadius: 6, color: C.textDim, fontSize: 10, fontFamily: font, cursor: "pointer" }}>
              <RefreshCw size={10} /> Refresh
            </button>
            <button onClick={onLogout} style={{ marginTop: 8, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "5px 0", background: "transparent", border: `1px solid ${C.red}33`, borderRadius: 6, color: C.red, fontSize: 10, fontFamily: font, cursor: "pointer", transition: "all 0.2s" }} onMouseOver={(e) => e.currentTarget.style.background = C.redDim} onMouseOut={(e) => e.currentTarget.style.background = "transparent"}>
              <XCircle size={10} /> Logout
            </button>

            <div style={{ marginTop: 24, textAlign: "center", display: "flex", flexDirection: "column", gap: 3 }}>
              <span style={{ fontSize: 12, fontWeight: 800, fontFamily: fontUI, letterSpacing: "-0.2px", color: C.textDim }}>NexaSOC</span>
              <span style={{ fontSize: 8, color: C.textMuted, fontFamily: font, textTransform: "uppercase", letterSpacing: "0.1em" }}>Platform v1.0</span>
            </div>
          </div>
          </nav>
        </div>

        {/* Main content */}
        <main style={{ flex: 1, minWidth: 0, overflowY: "auto", padding: 20, position: "relative" }}>

          {/* Loading overlay */}
          {loading && (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: `${C.bg}dd`, zIndex: 10, borderRadius: 8 }}>
              <div style={{ textAlign: "center" }}>
                <RefreshCw size={28} color={C.accent} style={{ animation: "spin 1s linear infinite" }} />
                <div style={{ marginTop: 12, fontSize: 13, color: C.accent, fontFamily: font }}>Connecting to SOC platforms...</div>
                <div style={{ marginTop: 4, fontSize: 10, color: C.textDim, fontFamily: font }}>Elasticsearch • TheHive • MISP • Cortex</div>
              </div>
            </div>
          )}

          {/* Connection errors banner */}
          {Object.keys(errors).length > 0 && !loading && (
            <div style={{ marginBottom: 12, padding: "10px 16px", background: C.orangeDim, border: `1px solid ${C.orange}44`, borderRadius: 8, display: "flex", alignItems: "center", gap: 10 }}>
              <AlertTriangle size={14} color={C.orange} />
              <span style={{ fontSize: 11, color: C.orange, fontFamily: font }}>
                Some services unreachable: {Object.keys(errors).join(", ")} — data may be incomplete
              </span>
              <button onClick={refresh} style={{ marginLeft: "auto", background: "none", border: `1px solid ${C.orange}44`, borderRadius: 4, color: C.orange, fontSize: 10, padding: "2px 8px", cursor: "pointer", fontFamily: font }}>Retry</button>
            </div>
          )}

          {/* Stats sub-line */}
          <div style={{ marginBottom: 12, display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={() => setSidebarOpen(!sidebarOpen)} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 6, width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: C.textDim, transition: "all 0.2s", flexShrink: 0 }} onMouseOver={e => { e.currentTarget.style.background = C.borderLight; e.currentTarget.style.color = C.text; }} onMouseOut={e => { e.currentTarget.style.background = C.bg; e.currentTarget.style.color = C.textDim; }}>
              <Menu size={13} />
            </button>
            {stats && (
              <div style={{ fontSize: 10, color: C.textDim, fontFamily: font, display: "flex", gap: 16 }}>
                <span>24h total: <strong style={{ color: C.text }}>{stats.total_24h || 0}</strong></span>
                <span>Auto-refresh: 30s</span>
                <span>Last update: {now.toLocaleTimeString("en-US", { hour12: false })}</span>
              </div>
            )}
          </div>

          {/* ─── OVERVIEW TAB ─── */}
          {activeTab === "overview" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20, animation: "slide-in 0.3s ease" }}>
              {/* Stats Row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 12 }}>
                <StatCard icon={AlertTriangle} label="Total Alerts" value={alerts.length} sub={`${criticalCount} critical`} color={C.red} />
                <StatCard icon={Zap} label="High Severity" value={highCount} sub="Level 8-11" color={C.orange} />
                <StatCard icon={FileText} label="Open Cases" value={openCases} sub={`${cases.length} total`} color={C.blue} />
                <StatCard icon={Globe} label="Active IOCs" value={iocs.length} sub="From MISP" color={C.purple} />
                <StatCard icon={Activity} label="Analyses Run" value={analyses.length} sub="Via Cortex" color={C.cyan} />
              </div>

              {/* Risk Distribution and Top Risk Sources */}
              <RiskCharts alerts={alerts} />

              {/* Two-column: Alerts + Chatbot */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                {/* Recent Alerts */}
                <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
                  <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <AlertTriangle size={15} color={C.red} />
                      <span style={{ fontSize: 13, fontWeight: 600 }}>Recent Alerts</span>
                    </div>
                    <span style={{ fontSize: 10, color: C.textDim, fontFamily: font }}>Last 24h</span>
                  </div>
                  <div style={{ maxHeight: 370, overflowY: "auto" }}>
                    {alerts.slice(0, 6).map((alert, i) => (
                      <div
                        key={alert.id}
                        className="alert-row"
                        onClick={() => setSelectedAlert(alert)}
                        style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 18px", borderBottom: `1px solid ${C.border}11`, cursor: "pointer", transition: "background 0.15s" }}
                      >
                        <LevelBar level={alert.level} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 500, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{alert.rule}</div>
                          <div style={{ fontSize: 10, color: C.textDim, fontFamily: font }}>{alert.src_ip} → {alert.agent}</div>
                        </div>
                        <StatusDot status={alert.status} />
                        <TimeAgo ts={alert.timestamp} />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chatbot */}
                <ChatBot alerts={alerts} cases={cases} iocs={iocs} analyses={analyses} />
              </div>

              {/* Bottom Row: Cases + IOCs */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                {/* Cases */}
                <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
                  <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 8 }}>
                    <FileText size={15} color={C.blue} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>TheHive Cases</span>
                  </div>
                  {filteredCases.slice(0, 8).map(c => (
                    <div key={c.id} style={{ padding: "12px 18px", borderBottom: `1px solid ${C.border}11`, display: "flex", alignItems: "center", gap: 12 }}>
                      <SeverityBadge level={c.severity} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.title}</div>
                        <div style={{ fontSize: 10, color: C.textDim, fontFamily: font }}>{c.id} • {c.tasks} tasks • {c.observables} observables</div>
                      </div>
                      <StatusDot status={c.status} />
                    </div>
                  ))}
                </div>

                {/* IOCs */}
                <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
                  <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 8 }}>
                    <Globe size={15} color={C.purple} />
                    <span style={{ fontSize: 13, fontWeight: 600 }}>MISP Threat Intel</span>
                  </div>
                  {filteredIOCs.slice(0, 8).map((ioc, i) => (
                    <div key={ioc.id || i} style={{ padding: "12px 18px", borderBottom: `1px solid ${C.border}11`, display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: 10, fontFamily: font, color: C.textDim, minWidth: 48 }}>{ioc.type}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontFamily: font, fontWeight: 500, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ioc.value}</div>
                        <div style={{ display: "flex", gap: 4, marginTop: 3, flexWrap: "wrap" }}>
                          {(ioc.tags || []).slice(0, 4).map(t => (
                            <span key={t} style={{ fontSize: 9, fontFamily: font, padding: "1px 6px", background: C.purpleDim, color: C.purple, borderRadius: 3, border: `1px solid ${C.purple}33` }}>{t}</span>
                          ))}
                        </div>
                      </div>
                      <SeverityBadge level={(ioc.threat_level || "medium").toUpperCase()} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ─── ALERTS TAB ─── */}
          {activeTab === "alerts" && (
            <div style={{ animation: "slide-in 0.3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>Wazuh Alerts</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <select value={alertFilters.severity} onChange={e => setAlertFilters(f => ({ ...f, severity: e.target.value }))} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.textDim, fontSize: 11, padding: "4px 8px", borderRadius: 6, outline: "none", cursor: "pointer" }}>
                    <option value="all">All Severities</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  
                  <select value={alertFilters.agent} onChange={e => setAlertFilters(f => ({ ...f, agent: e.target.value }))} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.textDim, fontSize: 11, padding: "4px 8px", borderRadius: 6, outline: "none", cursor: "pointer", maxWidth: 120 }}>
                    <option value="all">All Agents</option>
                    {uniqueAgents.map(ag => <option key={ag} value={ag}>{ag}</option>)}
                  </select>
                  
                  <select value={alertFilters.sort} onChange={e => setAlertFilters(f => ({ ...f, sort: e.target.value }))} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.textDim, fontSize: 11, padding: "4px 8px", borderRadius: 6, outline: "none", cursor: "pointer" }}>
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                  </select>
                  
                  <span style={{ fontSize: 11, color: C.textDim, fontFamily: font, marginLeft: 8 }}>{filteredAlerts.length} alerts</span>
                </div>
              </div>
              <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
                <div style={{ display: "grid", gridTemplateColumns: "70px 1fr 130px 120px 90px 80px", padding: "10px 18px", borderBottom: `1px solid ${C.border}`, fontSize: 10, color: C.textMuted, fontFamily: font, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  <span>Level</span><span>Rule / Description</span><span>Source IP</span><span>Agent</span><span>Status</span><span>Time</span>
                </div>
                {filteredAlerts.map(alert => (
                  <div key={alert.id} className="alert-row" onClick={() => setSelectedAlert(alert)} style={{ display: "grid", gridTemplateColumns: "70px 1fr 130px 120px 90px 80px", padding: "12px 18px", borderBottom: `1px solid ${C.border}08`, cursor: "pointer", alignItems: "center", transition: "background 0.15s" }}>
                    <LevelBar level={alert.level} />
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 500 }}>{alert.rule}</div>
                      <div style={{ fontSize: 10, color: C.textDim }}>{alert.description}</div>
                    </div>
                    <span style={{ fontSize: 12, fontFamily: font, color: C.orange }}>{alert.src_ip}</span>
                    <span style={{ fontSize: 11, fontFamily: font, color: C.textDim }}>{alert.agent}</span>
                    <StatusDot status={alert.status} />
                    <TimeAgo ts={alert.timestamp} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── CASES TAB ─── */}
          {activeTab === "cases" && (
            <div style={{ animation: "slide-in 0.3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>TheHive Cases</h2>
                <span style={{ fontSize: 11, color: C.textDim, fontFamily: font }}>{cases.length} cases</span>
              </div>
              <div style={{ display: "grid", gap: 12 }}>
                {filteredCases.map(c => (
                  <div key={c.id} style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, padding: 20 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <SeverityBadge level={c.severity} />
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{c.title}</span>
                      </div>
                      <StatusDot status={c.status} />
                    </div>
                    <div style={{ display: "flex", gap: 24, fontSize: 11, color: C.textDim, fontFamily: font, flexWrap: "wrap" }}>
                      <span>ID: {c.number || c.id}</span>
                      <span>Assignee: {c.assignee}</span>
                      <span>Tasks: {typeof c.tasks === "object" ? Object.values(c.tasks).reduce((a,b) => a+b, 0) : (c.tasks || 0)}</span>
                      <span>Observables: {typeof c.observables === "object" ? Object.values(c.observables).reduce((a,b) => a+b, 0) : (c.observables || 0)}</span>
                      {c.tags && c.tags.length > 0 && <span>Tags: {c.tags.slice(0, 3).join(", ")}</span>}
                      <span>Created: {new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── THREAT INTEL TAB ─── */}
          {activeTab === "intel" && (
            <div style={{ animation: "slide-in 0.3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>MISP Threat Intelligence</h2>
                <span style={{ fontSize: 11, color: C.textDim, fontFamily: font }}>{iocs.length} IOCs</span>
              </div>
              <div style={{ background: C.bgCard, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
                <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 200px 120px 90px", padding: "10px 18px", borderBottom: `1px solid ${C.border}`, fontSize: 10, color: C.textMuted, fontFamily: font, textTransform: "uppercase", letterSpacing: "0.08em" }}>
                  <span>Type</span><span>Value</span><span>Event</span><span>Tags</span><span>Threat</span>
                </div>
                {filteredIOCs.map((ioc, i) => (
                  <div key={ioc.id || i} style={{ display: "grid", gridTemplateColumns: "80px 1fr 200px 120px 90px", padding: "12px 18px", borderBottom: `1px solid ${C.border}08`, alignItems: "center" }}>
                    <span style={{ fontSize: 10, fontFamily: font, color: C.cyan }}>{ioc.type}</span>
                    <span style={{ fontSize: 12, fontFamily: font, fontWeight: 500 }}>{ioc.value}</span>
                    <span style={{ fontSize: 11, color: C.textDim }}>{ioc.category || ioc.event || ""}</span>
                    <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                      {(ioc.tags || []).slice(0, 3).map(t => (
                        <span key={t} style={{ fontSize: 9, fontFamily: font, padding: "1px 5px", background: C.purpleDim, color: C.purple, borderRadius: 3 }}>{t}</span>
                      ))}
                    </div>
                    <SeverityBadge level={(ioc.threat_level || "medium").toUpperCase()} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── ANALYSIS TAB ─── */}
          {activeTab === "analysis" && (
            <div style={{ animation: "slide-in 0.3s ease" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>Cortex Analyses</h2>
                <span style={{ fontSize: 11, color: C.textDim, fontFamily: font }}>{analyses.length} analyses</span>
              </div>
              <div style={{ display: "grid", gap: 12 }}>
                {analyses.map(a => {
                  const linkedCase = cases.find(c => c.title?.includes(a.target) || c.description?.includes(a.target) || (c.tags && c.tags.includes(a.target)));
                  return (
                    <div key={a.id} onClick={() => loadJobReport(a)} style={{ background: C.bgCard, border: `1px solid ${C.border}`, cursor: "pointer", borderRadius: 12, padding: 18, display: "flex", alignItems: "center", gap: 16, transition: "background 0.15s" }} onMouseOver={(e) => e.currentTarget.style.background = C.bgCardHover} onMouseOut={(e) => e.currentTarget.style.background = C.bgCard}>
                      <div style={{ width: 42, height: 42, borderRadius: 10, background: C.cyanDim, border: `1px solid ${C.cyan}33`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <Zap size={18} color={C.cyan} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{a.analyzer}</span>
                          <span style={{ fontSize: 10, fontFamily: font, padding: "1px 6px", background: a.status === "Success" ? C.accentDim : C.orangeDim, color: a.status === "Success" ? C.accent : C.orange, borderRadius: 3, border: `1px solid ${(a.status === "Success" ? C.accent : C.orange)}33` }}>{a.status}</span>
                          {a.dataType && <span style={{ fontSize: 9, fontFamily: font, padding: "1px 5px", background: C.blueDim, color: C.blue, borderRadius: 3 }}>{a.dataType}</span>}
                          {a.isMalicious && <span style={{ fontSize: 9, fontFamily: font, padding: "1px 6px", background: C.redDim, color: C.red, borderRadius: 4, border: `1px solid ${C.red}55`, fontWeight: 700, textTransform: "uppercase" }}>Malicious</span>}
                          {linkedCase && <span style={{ fontSize: 9, fontFamily: font, padding: "1px 6px", background: C.purpleDim, color: C.purple, borderRadius: 4, border: `1px solid ${C.purple}55` }}>Case: {linkedCase.id || linkedCase.title}</span>}
                        </div>
                        <div style={{ fontSize: 11, color: C.textDim, fontFamily: font }}>Target: <span style={{ color: C.orange }}>{a.target}</span></div>
                        {a.result && <div style={{ fontSize: 12, color: C.text, marginTop: 4 }}>{a.result}</div>}
                      </div>
                      <TimeAgo ts={a.createdAt || a.date} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ── ALERT DETAIL DRAWER ─── */}
      {selectedAlert && (
        <div style={{ position: "fixed", top: 0, right: 0, width: 420, height: "100vh", background: C.bgCard, borderLeft: `1px solid ${C.border}`, zIndex: 500, display: "flex", flexDirection: "column", animation: "slide-in 0.25s ease", boxShadow: `-10px 0 40px ${C.bg}cc` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: `1px solid ${C.border}` }}>
            <span style={{ fontSize: 14, fontWeight: 600 }}>Alert Detail</span>
            <button onClick={() => setSelectedAlert(null)} style={{ background: "none", border: "none", cursor: "pointer", color: C.textDim }}>
              <X size={18} />
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <LevelBar level={selectedAlert.level} />
              <StatusDot status={selectedAlert.status} />
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>{selectedAlert.rule}</h3>
            <p style={{ fontSize: 12, color: C.textDim, lineHeight: 1.6, marginBottom: 20 }}>{selectedAlert.description}</p>

            {[
              { label: "Alert ID", value: selectedAlert.id },
              { label: "Source IP", value: selectedAlert.src_ip },
              { label: "Agent", value: selectedAlert.agent },
              { label: "Timestamp", value: new Date(selectedAlert.timestamp).toLocaleString() },
              { label: "Rule Level", value: selectedAlert.level },
            ].map(({ label, value }) => (
              <div key={label} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.border}11` }}>
                <span style={{ fontSize: 11, color: C.textDim, fontFamily: font }}>{label}</span>
                <span style={{ fontSize: 12, fontFamily: font, color: C.text }}>{value}</span>
              </div>
            ))}

            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 11, color: C.textMuted, fontFamily: font, textTransform: "uppercase", letterSpacing: "0.08em" }}>Quick Actions</div>
              {[
                {
                  label: "Search in MISP",
                  icon: Globe,
                  color: C.purple,
                  action: async () => {
                    try {
                      const r = await fetch(`${API_BASE}/api/iocs/search`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ value: selectedAlert.src_ip }),
                      });
                      const data = await r.json();
                      alert(`MISP: Found ${data.length} matching IOC(s) for ${selectedAlert.src_ip}`);
                    } catch (e) { alert("MISP search failed: " + e.message); }
                  },
                },
                {
                  label: "Generate AI Report",
                  icon: Bot,
                  color: C.accent,
                  action: async () => {
                    try {
                      const r = await fetch(`${API_BASE}/api/n8n/generate-ai-report`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ alert: selectedAlert }),
                      });
                      const data = await r.json();
                      alert(data.success ? "AI Report generation triggered in n8n!" : "Failed: " + JSON.stringify(data));
                    } catch (e) { alert("Trigger failed: " + e.message); }
                  },
                },
                {
                  label: "Run Full Analysis (n8n)",
                  icon: Zap,
                  color: C.cyan,
                  action: async () => {
                    try {
                      const r = await fetch(`${API_BASE}/api/n8n/analyze-incident`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ alert: selectedAlert }),
                      });
                      const data = await r.json();
                      alert(data.success ? "Analysis pipeline triggered!" : "Failed: " + JSON.stringify(data));
                    } catch (e) { alert("n8n trigger failed: " + e.message); }
                  },
                },
                {
                  label: "Create TheHive Case (n8n)",
                  icon: FileText,
                  color: C.blue,
                  action: async () => {
                    try {
                      const r = await fetch(`${API_BASE}/api/n8n/create-case`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ alert: selectedAlert }),
                      });
                      const data = await r.json();
                      alert(data.success ? "Case creation triggered!" : "Failed: " + JSON.stringify(data));
                    } catch (e) { alert("n8n trigger failed: " + e.message); }
                  },
                },
              ].map(({ label, icon: Icon, color, action }) => (
                <button key={label} onClick={action} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text, fontSize: 12, fontFamily: fontUI, cursor: "pointer", textAlign: "left", transition: "border-color 0.2s" }}>
                  <Icon size={14} color={color} />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── CORTEX JOB DRAWER ─── */}
      {selectedJob && (
        <div style={{ position: "fixed", top: 0, right: 0, width: 550, height: "100vh", background: C.bgCard, borderLeft: `1px solid ${C.border}`, zIndex: 500, display: "flex", flexDirection: "column", animation: "slide-in 0.25s ease", boxShadow: `-10px 0 40px ${C.bg}cc` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: `1px solid ${C.border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Zap size={16} color={C.cyan} />
              <span style={{ fontSize: 14, fontWeight: 600 }}>Cortex Analysis Report</span>
            </div>
            <button onClick={() => setSelectedJob(null)} style={{ background: "none", border: "none", cursor: "pointer", color: C.textDim }}>
              <X size={18} />
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
            {jobReportLoading ? (
              <div style={{ color: C.textDim, fontSize: 13, fontFamily: fontUI, display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 12, height: 12, border: `2px solid ${C.cyan}`, borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
                Loading report from Cortex...
              </div>
            ) : jobReport ? (
              <div>
                <div style={{ marginBottom: 16, display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                  <div style={{ flex: 1, minWidth: 0, paddingRight: 16 }}>
                    <h3 style={{ fontSize: 16, fontWeight: 700, color: C.text, marginBottom: 4 }}>{selectedJob.analyzer}</h3>
                    <div style={{ fontSize: 11, color: C.textDim, fontFamily: font }}>Job ID: {selectedJob.id}</div>
                    <div style={{ fontSize: 11, color: C.textDim, fontFamily: font, marginTop: 4 }}>Target: <span style={{ color: C.orange, wordBreak: "break-all" }}>{selectedJob.target}</span></div>
                  </div>
                  <div style={{ display: "flex", flexShrink: 0, background: C.bgCardHover, borderRadius: 6, border: `1px solid ${C.border}`, overflow: "hidden", padding: 2 }}>
                    <button onClick={() => setReportView("table")} style={{ background: reportView === "table" ? C.border : "transparent", color: reportView === "table" ? C.text : C.textDim, border: "none", padding: "4px 12px", fontSize: 11, fontWeight: 600, fontFamily: fontUI, borderRadius: 4, cursor: "pointer", transition: "all 0.2s" }}>Table</button>
                    <button onClick={() => setReportView("json")} style={{ background: reportView === "json" ? C.border : "transparent", color: reportView === "json" ? C.text : C.textDim, border: "none", padding: "4px 12px", fontSize: 11, fontWeight: 600, fontFamily: fontUI, borderRadius: 4, cursor: "pointer", transition: "all 0.2s" }}>JSON</button>
                  </div>
                </div>
                <div style={{ background: C.bg, padding: 16, borderRadius: 8, border: `1px solid ${C.border}`, overflowX: "auto" }}>
                  {reportView === "json" ? (
                    <div style={{ fontFamily: font, fontSize: 11, color: C.accent, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
                      {JSON.stringify(jobReport.report || jobReport, null, 2)}
                    </div>
                  ) : (
                    <ObjectTable data={jobReport.report || jobReport} />
                  )}
                </div>
              </div>
            ) : (
              <div style={{ color: C.red, fontSize: 13, fontFamily: fontUI }}>Failed to load report.</div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div style={{ position: "fixed", bottom: 24, right: 24, background: C.bgCard, border: `1px solid ${C.blue}`, padding: "12px 20px", borderRadius: 8, color: C.text, display: "flex", alignItems: "center", gap: 12, zIndex: 9999, animation: "slide-in 0.3s ease", boxShadow: `0 10px 30px #000000` }}>
          <Bot size={20} color={C.blue} />
          <span style={{ fontSize: 14, fontWeight: 600, fontFamily: font }}>{toast}</span>
        </div>
      )}

      {/* ── NOTIFICATIONS DRAWER ─── */}
      {notificationsOpen && (
        <div style={{ position: "fixed", top: 0, right: 0, width: 420, height: "100vh", background: C.bgCard, borderLeft: `1px solid ${C.border}`, zIndex: 500, display: "flex", flexDirection: "column", animation: "slide-in 0.25s ease", boxShadow: `-10px 0 40px ${C.bg}cc` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: `1px solid ${C.border}` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Bot size={18} color={C.blue} />
              <span style={{ fontSize: 14, fontWeight: 600 }}>AI Reports</span>
            </div>
            <button onClick={() => setNotificationsOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: C.textDim }}>
              <X size={18} />
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
            {aiReports.length === 0 ? (
              <div style={{ color: C.textDim, fontSize: 13, textAlign: "center", marginTop: 40, display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                <Bot size={32} color={C.textMuted} />
                No AI reports available yet.
                <div style={{ fontSize: 11, color: C.textMuted }}>Reports triggered via n8n webhook will appear here.</div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {aiReports.map(rep => (
                  <div key={rep.id} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 10, padding: 16, boxShadow: `0 4px 12px ${C.bg}88` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16, alignItems: "center", padding: "0 4px" }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: C.blue, display: "flex", alignItems: "center", gap: 8 }}><Bot size={16} color={C.blue}/> {rep.title || "Automated AI Analysis"}</span>
                      <TimeAgo ts={rep.timestamp} />
                    </div>
                    <FormattedMarkdown text={rep.message || rep.content || rep.report || rep.text || rep} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── AUTHENTICATION ──────────────────────────────────────────────
function AuthContainer({ title, subtitle, children, toggleMode, toggleText }) {
  return (
    <div style={{ background: C.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: C.text, fontFamily: fontUI }}>
      <div style={{ width: 400, padding: 32, background: C.bgCard, borderRadius: 16, border: `1px solid ${C.border}`, boxShadow: `0 20px 40px -10px #00000088` }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 32 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", marginBottom: 12 }}>
            <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: "0.02em", fontFamily: "'Rajdhani', sans-serif", lineHeight: 1, marginRight: "-0.02em" }}>
              <span style={{ color: "#ffffff" }}>Nexa</span>
              <span style={{ color: "#1DE9B6" }}>SOC</span>
            </div>
            <div style={{ fontSize: 10, color: "#1DE9B6", fontFamily: font, letterSpacing: "0.25em", textTransform: "uppercase", fontWeight: 600, marginTop: 6, opacity: 0.8, marginRight: "-0.25em" }}>SECURITY OPERATIONS CENTER</div>
          </div>
          <div style={{ fontSize: 13, color: C.textDim }}>{subtitle}</div>
        </div>
        {children}
        <div style={{ marginTop: 24, textAlign: "center" }}>
          <button onClick={toggleMode} style={{ background: "none", border: "none", color: C.textDim, fontSize: 13, cursor: "pointer", textDecoration: "underline" }}>{toggleText}</button>
        </div>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin, onSwitchToSignup }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(true);
        setTimeout(() => onLogin(data.token), 1200);
        return;
      } else {
        setError(data.error || "Login failed");
      }
    } catch (err) { setError(err.message); }
    setLoading(false);
  };

  return (
    <AuthContainer title="Welcome Back" subtitle="Log in to the NexaSOC Dashboard" toggleMode={onSwitchToSignup} toggleText="Don't have an account? Create one">
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {success && <div style={{ background: C.accentDim, border: `1px solid ${C.accent}55`, color: C.accent, padding: 12, borderRadius: 8, fontSize: 13, textAlign: "center", fontWeight: 600 }}>Login successful! Redirecting...</div>}
        {error && !success && <div style={{ background: C.redDim, border: `1px solid ${C.red}55`, color: C.red, padding: 12, borderRadius: 8, fontSize: 13, textAlign: "center" }}>{error}</div>}
        <input type="text" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} required style={{ background: C.bg, border: `1px solid ${C.border}`, padding: 12, borderRadius: 8, color: C.text, outline: "none" }} />
        <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ background: C.bg, border: `1px solid ${C.border}`, padding: 12, borderRadius: 8, color: C.text, outline: "none" }} />
        <button type="submit" disabled={loading || success} style={{ background: C.accent, color: C.bg, padding: 12, borderRadius: 8, border: "none", fontWeight: 700, cursor: "pointer", opacity: (loading || success) ? 0.7 : 1 }}>{(loading && !success) ? "Authenticating..." : success ? "Verified" : "Sign In"}</button>
      </form>
    </AuthContainer>
  );
}

function SignupScreen({ onSignup, onSwitchToLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/signup`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.success) {
        onSignup(data.token);
      } else {
        setError(data.error || "Signup failed");
      }
    } catch (err) { setError(err.message); }
    setLoading(false);
  };

  return (
    <AuthContainer title="Create Account" subtitle="Enroll a new analyst to NexaSOC" toggleMode={onSwitchToLogin} toggleText="Already have an account? Log in">
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && <div style={{ background: C.redDim, border: `1px solid ${C.red}55`, color: C.red, padding: 12, borderRadius: 8, fontSize: 13, textAlign: "center" }}>{error}</div>}
        <input type="text" placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} required style={{ background: C.bg, border: `1px solid ${C.border}`, padding: 12, borderRadius: 8, color: C.text, outline: "none" }} />
        <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required style={{ background: C.bg, border: `1px solid ${C.border}`, padding: 12, borderRadius: 8, color: C.text, outline: "none" }} />
        <button type="submit" disabled={loading} style={{ background: C.accent, color: C.bg, padding: 12, borderRadius: 8, border: "none", fontWeight: 700, cursor: "pointer", opacity: loading ? 0.7 : 1 }}>{loading ? "Creating..." : "Sign Up"}</button>
      </form>
    </AuthContainer>
  );
}

// ── ROOT APP ────────────────────────────────────────────────────
export default function NexaSOCDashboard() {
  const [authMode, setAuthMode] = useState("LOADING");
  const [session, setSession] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("nexasoc_token");
    if (token) {
      setSession(token);
      setAuthMode("DASHBOARD");
    } else {
      setAuthMode("LOGIN");
    }
  }, []);

  const handleLogin = (token) => {
    localStorage.setItem("nexasoc_token", token);
    setSession(token);
    setAuthMode("DASHBOARD");
  };

  const handleLogout = () => {
    localStorage.removeItem("nexasoc_token");
    setSession(null);
    setAuthMode("LOGIN");
  };

  if (authMode === "LOADING") return <div style={{ background: C.bg, height: "100vh" }} />;
  if (authMode === "LOGIN") return <LoginScreen onLogin={handleLogin} onSwitchToSignup={() => setAuthMode("SIGNUP")} />;
  if (authMode === "SIGNUP") return <SignupScreen onSignup={handleLogin} onSwitchToLogin={() => setAuthMode("LOGIN")} />;

  return <DashboardArea onLogout={handleLogout} />;
}
