import express from "express";
import cors from "cors";
import https from "https";
import nodeFetch from "node-fetch";
import fs from "fs";
import crypto from "crypto";

const globalAgent = new https.Agent({ rejectUnauthorized: false });

async function safeFetch(url, options = {}) {
  const timeout = options.timeout || 15000;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  if (url.startsWith("https://")) {
    options.agent = globalAgent;
  } else {
    delete options.agent;
  }

  try {
    const r = await nodeFetch(url, { ...options, signal: controller.signal });
    const originalJson = r.json.bind(r);
    r.json = async () => {
      try {
        return await originalJson();
      } catch (e) {
        throw new Error(`JSON parsing error from ${url.split("?")[0]}: ${e.message}`);
      }
    };
    return r;
  } finally {
    clearTimeout(id);
  }
}

const app = express();
app.use(cors());
app.use(express.json());

// ── Skip SSL verification for self-signed certs (MISP, Elasticsearch) ──
// (Handled by globalAgent within safeFetch)

// ══════════════════════════════════════════════════════════════════
//  CONFIGURATION — Replace with your actual API keys
// ══════════════════════════════════════════════════════════════════
const CONFIG = {
  elasticsearch: {
    url: process.env.ES_URL || "https://192.168.24.131:9200",
    user: process.env.ES_USER || "elastic",
    pass: process.env.ES_PASS || "G02GeAuxzvY3mYHnXwWQ",
  },
  thehive: {
    url: process.env.THEHIVE_URL || "http://host.docker.internal:9000",
    apiKey: process.env.THEHIVE_API_KEY || "gWMloZ1yRIR9zALp/xsuOgdhun2whKNA",
  },
  misp: {
    url: process.env.MISP_URL || "https://host.docker.internal:8443",
    apiKey: process.env.MISP_API_KEY || "3YqdWTSahHXABEkSYuzAAs8i3jfEul7YxldeJyoT",
  },
  cortex: {
    url: process.env.CORTEX_URL || "http://host.docker.internal:9001",
    apiKey: process.env.CORTEX_API_KEY || "QwpCRE5n9M31shYnjigQRdotm7zTyp7m",
  },
  n8n: {
    url: process.env.N8N_URL || "http://host.docker.internal:5678",
    apiKey: process.env.N8N_API_KEY || "",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
  },
  nexasocUrl: process.env.NEXASOC_URL || "http://host.docker.internal:3000",
};

// ── Helper: Elasticsearch auth header ──
function esHeaders() {
  const token = Buffer.from(`${CONFIG.elasticsearch.user}:${CONFIG.elasticsearch.pass}`).toString("base64");
  return { Authorization: `Basic ${token}`, "Content-Type": "application/json" };
}

// ══════════════════════════════════════════════════════════════════
//  AUTHENTICATION BACKEND
// ══════════════════════════════════════════════════════════════════
const USERS_FILE = "./users.json";
if (!fs.existsSync(USERS_FILE)) {
  fs.writeFileSync(USERS_FILE, JSON.stringify({}));
}

function getUsers() {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, "utf-8"));
  } catch (e) {
    return {};
  }
}

function saveUsers(users) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

app.post("/api/auth/signup", (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Missing fields" });
    const users = getUsers();
    if (users[username]) return res.status(400).json({ error: "User already exists" });

    const salt = crypto.randomBytes(16).toString("hex");
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");

    users[username] = { salt, hash };
    saveUsers(users);

    const token = crypto.randomBytes(32).toString("hex");
    res.json({ success: true, token, username });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Missing fields" });
    const users = getUsers();
    const user = users[username];
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const hash = crypto.pbkdf2Sync(password, user.salt, 1000, 64, "sha512").toString("hex");
    if (hash === user.hash) {
      const token = crypto.randomBytes(32).toString("hex");
      res.json({ success: true, token, username });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ══════════════════════════════════════════════════════════════════
//  HEALTH CHECK
// ══════════════════════════════════════════════════════════════════
app.get("/api/health", async (req, res) => {
  const checks = {};

  // Elasticsearch
  try {
    const r = await safeFetch(`${CONFIG.elasticsearch.url}/_cluster/health`, { headers: esHeaders() });
    checks.elasticsearch = r.ok ? "online" : "error";
  } catch { checks.elasticsearch = "offline"; }

  // TheHive
  try {
    const r = await safeFetch(`${CONFIG.thehive.url}/api/v1/user/current`, {
      headers: { Authorization: `Bearer ${CONFIG.thehive.apiKey}` },
    });
    checks.thehive = r.ok ? "online" : "error";
  } catch { checks.thehive = "offline"; }

  // MISP
  try {
    const r = await safeFetch(`${CONFIG.misp.url}/servers/getPyMISPVersion.json`, {
      headers: { Authorization: CONFIG.misp.apiKey, Accept: "application/json" }
    });
    checks.misp = r.ok ? "online" : "error";
  } catch { checks.misp = "offline"; }

  // Cortex
  try {
    const r = await safeFetch(`${CONFIG.cortex.url}/api/status`, {
      headers: { Authorization: `Bearer ${CONFIG.cortex.apiKey}` },
    });
    checks.cortex = r.ok ? "online" : "error";
  } catch { checks.cortex = "offline"; }

  // n8n
  try {
    const r = await safeFetch(`${CONFIG.n8n.url}/api/v1/workflows?limit=1`, {
      headers: { "X-N8N-API-KEY": CONFIG.n8n.apiKey || "", Accept: "application/json" },
      timeout: 5000,
    });
    checks.n8n = r.ok ? "online" : "error";
  } catch { checks.n8n = "offline"; }

  // Gemini
  checks.gemini = CONFIG.gemini.apiKey ? "configured" : "not_configured";

  res.json(checks);
});

// ══════════════════════════════════════════════════════════════════
//  ELASTICSEARCH — Wazuh Alerts
// ══════════════════════════════════════════════════════════════════

// GET /api/alerts?size=50&level=8&agent=web-server-01&q=brute+force
app.get("/api/alerts", async (req, res) => {
  try {
    const size = parseInt(req.query.size) || 50;
    const level = parseInt(req.query.level) || 0;
    const agentName = req.query.agent || "";
    const search = req.query.q || "";

    const must = [{ range: { "rule.level": { gte: level } } }];
    if (agentName) must.push({ match: { "agent.name": agentName } });
    if (search) must.push({ multi_match: { query: search, fields: ["rule.description", "rule.groups", "data.srcip", "agent.name"] } });

    const body = {
      size,
      sort: [{ timestamp: { order: "desc" } }],
      query: { bool: { must } },
    };

    const r = await safeFetch(`${CONFIG.elasticsearch.url}/wazuh-alerts-*/_search`, {
      method: "POST", headers: esHeaders(), body: JSON.stringify(body)
    });
    const data = await r.json();

    const alerts = (data.hits?.hits || []).map((hit) => {
      const s = hit._source;
      return {
        id: hit._id,
        timestamp: s.timestamp || s["@timestamp"],
        rule: s.rule?.description || "Unknown rule",
        rule_id: s.rule?.id,
        level: s.rule?.level || 0,
        groups: s.rule?.groups || [],
        agent: s.agent?.name || "unknown",
        agent_id: s.agent?.id,
        src_ip: s.data?.srcip || s.data?.src_ip || "N/A",
        dst_ip: s.data?.dstip || s.data?.dst_ip || "",
        description: s.rule?.description || "",
        full_log: s.full_log || "",
        mitre: s.rule?.mitre || {},
        status: "new",
      };
    });

    res.json({ total: data.hits?.total?.value || 0, alerts });
  } catch (err) {
    console.error("ES alerts error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/alerts/stats — aggregated alert statistics
app.get("/api/alerts/stats", async (req, res) => {
  try {
    const body = {
      size: 0,
      query: { range: { timestamp: { gte: "now-24h" } } },
      aggs: {
        by_level: {
          range: {
            field: "rule.level",
            ranges: [
              { key: "low", from: 0, to: 5 },
              { key: "medium", from: 5, to: 8 },
              { key: "high", from: 8, to: 12 },
              { key: "critical", from: 12 },
            ],
          },
        },
        by_agent: { terms: { field: "agent.name", size: 20 } },
        by_rule: { terms: { field: "rule.description.keyword", size: 10 } },
        timeline: {
          date_histogram: { field: "timestamp", fixed_interval: "1h" },
        },
      },
    };

    const r = await safeFetch(`${CONFIG.elasticsearch.url}/wazuh-alerts-*/_search`, {
      method: "POST", headers: esHeaders(), body: JSON.stringify(body)
    });
    const data = await r.json();

    res.json({
      total_24h: data.hits?.total?.value || 0,
      by_level: data.aggregations?.by_level?.buckets || [],
      by_agent: data.aggregations?.by_agent?.buckets || [],
      top_rules: data.aggregations?.by_rule?.buckets || [],
      timeline: data.aggregations?.timeline?.buckets || [],
    });
  } catch (err) {
    console.error("ES stats error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════════
//  THEHIVE — Cases & Alerts
// ══════════════════════════════════════════════════════════════════
function thHeaders() {
  return { Authorization: `Bearer ${CONFIG.thehive.apiKey}`, "Content-Type": "application/json" };
}

// GET /api/cases?status=Open&limit=50
app.get("/api/cases", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const body = {
      query: [
        { _name: "listCase" },
        { _name: "sort", _fields: [{ _createdAt: "desc" }] },
        { _name: "page", from: 0, to: limit },
      ],
    };

    const r = await safeFetch(`${CONFIG.thehive.url}/api/v1/query?name=cases`, {
      method: "POST", headers: thHeaders(), body: JSON.stringify(body),
    });
    const data = await r.json();

    const cases = (Array.isArray(data) ? data : []).map((c) => ({
      id: c._id,
      number: c.number,
      title: c.title,
      description: c.description,
      severity: ["", "LOW", "MEDIUM", "HIGH", "CRITICAL"][c.severity] || "MEDIUM",
      severity_num: c.severity,
      status: c.status,
      stage: c.stage,
      assignee: c.assignee || "Unassigned",
      tags: c.tags || [],
      createdAt: c._createdAt,
      updatedAt: c._updatedAt,
      startDate: c.startDate,
      tlp: c.tlp || 0,
      pap: c.pap || 0,
      tasks: typeof c.tasks === "object" ? Object.values(c.tasks).reduce((a, b) => a + b, 0) : (c.tasks || 0),
      observables: typeof c.observables === "object" ? Object.values(c.observables).reduce((a, b) => a + b, 0) : (c.observables || 0),
    }));

    res.json({ total: cases.length, cases });
  } catch (err) {
    console.error("TheHive cases error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/cases/:id — single case detail
app.get("/api/cases/:id", async (req, res) => {
  try {
    const r = await safeFetch(`${CONFIG.thehive.url}/api/v1/case/${req.params.id}`, {
      headers: thHeaders(),
    });
    const data = await r.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/cases/:id/observables — case observables (IOCs)
app.get("/api/cases/:id/observables", async (req, res) => {
  try {
    const body = {
      query: [
        { _name: "getCase", idOrName: req.params.id },
        { _name: "observables" },
        { _name: "sort", _fields: [{ _createdAt: "desc" }] },
        { _name: "page", from: 0, to: 100 },
      ],
    };
    const r = await safeFetch(`${CONFIG.thehive.url}/api/v1/query?name=case-observables`, {
      method: "POST", headers: thHeaders(), body: JSON.stringify(body),
    });
    const data = await r.json();
    res.json(Array.isArray(data) ? data : []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/thehive/alerts — TheHive alerts (not Wazuh, but TH alerts)
app.get("/api/thehive/alerts", async (req, res) => {
  try {
    const body = {
      query: [
        { _name: "listAlert" },
        { _name: "sort", _fields: [{ _createdAt: "desc" }] },
        { _name: "page", from: 0, to: 50 },
      ],
    };
    const r = await safeFetch(`${CONFIG.thehive.url}/api/v1/query?name=alerts`, {
      method: "POST", headers: thHeaders(), body: JSON.stringify(body),
    });
    const data = await r.json();
    res.json(Array.isArray(data) ? data : []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════════
//  MISP — Threat Intelligence
// ══════════════════════════════════════════════════════════════════
function mispHeaders() {
  return { Authorization: CONFIG.misp.apiKey, Accept: "application/json", "Content-Type": "application/json" };
}

// GET /api/iocs?limit=50 — recent MISP attributes
app.get("/api/iocs", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const body = {
      returnFormat: "json",
      limit,
      page: 1,
      type: { OR: ["ip-src", "ip-dst", "domain", "hostname", "md5", "sha1", "sha256", "url", "email-src"] },
      enforceWarninglist: true,
    };

    const r = await safeFetch(`${CONFIG.misp.url}/attributes/restSearch`, {
      method: "POST", headers: mispHeaders(), body: JSON.stringify(body)
    });
    const data = await r.json();

    const attributes = (data.response?.Attribute || []).map((attr) => ({
      id: attr.id,
      event_id: attr.event_id,
      type: attr.type,
      value: attr.value,
      category: attr.category,
      to_ids: attr.to_ids,
      timestamp: attr.timestamp,
      comment: attr.comment || "",
      tags: (attr.Tag || []).map((t) => t.name),
      threat_level: attr.to_ids ? "high" : "medium",
    }));

    res.json({ total: attributes.length, iocs: attributes });
  } catch (err) {
    console.error("MISP IOC error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/iocs/search — search for a specific IOC
app.post("/api/iocs/search", async (req, res) => {
  try {
    const { value, type } = req.body;
    const body = { returnFormat: "json", value: value || "", type: type || undefined };

    const r = await safeFetch(`${CONFIG.misp.url}/attributes/restSearch`, {
      method: "POST", headers: mispHeaders(), body: JSON.stringify(body)
    });
    const data = await r.json();
    res.json(data.response?.Attribute || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/misp/events?limit=20 — recent MISP events
app.get("/api/misp/events", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const r = await safeFetch(`${CONFIG.misp.url}/events/restSearch`, {
      method: "POST",
      headers: mispHeaders(),
      body: JSON.stringify({ returnFormat: "json", limit, page: 1 })
    });
    const data = await r.json();
    const events = (data.response || []).map((e) => e.Event || e);
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════════
//  CORTEX — Analyses & Analyzers
// ══════════════════════════════════════════════════════════════════
function cortexHeaders() {
  return { Authorization: `Bearer ${CONFIG.cortex.apiKey}`, "Content-Type": "application/json" };
}

// GET /api/analyzers — list enabled analyzers
app.get("/api/analyzers", async (req, res) => {
  try {
    const r = await safeFetch(`${CONFIG.cortex.url}/api/analyzer`, { headers: cortexHeaders() });
    const data = await r.json();
    res.json(Array.isArray(data) ? data : []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analyses?limit=50 — recent Cortex jobs
app.get("/api/analyses", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const body = {
      query: {},
      range: `0-${limit}`,
      sort: ["-createdAt"],
    };

    const r = await safeFetch(`${CONFIG.cortex.url}/api/job/_search`, {
      method: "POST", headers: cortexHeaders(), body: JSON.stringify(body),
    });
    const data = await r.json();

    const analysesRaw = Array.isArray(data) ? data : [];
    const analyses = await Promise.all(analysesRaw.map(async (job) => {
      let isMalicious = false;
      if (job.status === "Success") {
        try {
          const r = await safeFetch(`${CONFIG.cortex.url}/api/job/${job.id}/report`, { headers: cortexHeaders() });
          const repText = await r.text();
          if (repText.toLowerCase().includes("malicious")) {
            isMalicious = true;
          }
        } catch (err) { }
      }
      return {
        id: job.id,
        analyzer: job.analyzerName || job.analyzerId,
        analyzerDefinition: job.analyzerDefinitionId,
        target: job.data || job.attachment?.name || "N/A",
        dataType: job.dataType,
        status: job.status,
        isMalicious,
        createdAt: job.createdAt,
        startDate: job.startDate,
        endDate: job.endDate,
        tlp: job.tlp,
        pap: job.pap,
      };
    }));

    res.json({ total: analyses.length, analyses });
  } catch (err) {
    console.error("Cortex analyses error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/analyses/:id/report — get full analysis report
app.get("/api/analyses/:id/report", async (req, res) => {
  try {
    const r = await safeFetch(`${CONFIG.cortex.url}/api/job/${req.params.id}/report`, {
      headers: cortexHeaders(),
    });
    const data = await r.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/analyze — submit a new analysis to Cortex
app.post("/api/analyze", async (req, res) => {
  try {
    const { analyzerId, data, dataType, tlp = 2 } = req.body;
    const body = { data, dataType, tlp };

    const r = await safeFetch(`${CONFIG.cortex.url}/api/analyzer/${analyzerId}/run`, {
      method: "POST", headers: cortexHeaders(), body: JSON.stringify(body),
    });
    const result = await r.json();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════════
//  N8N WEBHOOKS — Trigger workflows from dashboard
// ══════════════════════════════════════════════════════════════════

// POST /api/n8n/trigger — trigger an n8n webhook
app.post("/api/n8n/trigger", async (req, res) => {
  try {
    const { webhook, payload } = req.body;
    const url = `${CONFIG.n8n.url}/webhook/${webhook}`;
    const r = await safeFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await r.json().catch(() => ({ status: r.status }));
    res.json({ success: r.ok, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/n8n/analyze-incident — trigger the full analysis pipeline
app.post("/api/n8n/analyze-incident", async (req, res) => {
  try {
    const { alert } = req.body;
    const url = `${CONFIG.n8n.url}/webhook-test/wazuh-test`;
    const r = await safeFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(alert),
    });
    const data = await r.json().catch(() => ({ status: r.status }));
    res.json({ success: r.ok, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/n8n/create-case — trigger TheHive case creation via n8n
app.post("/api/n8n/create-case", async (req, res) => {
  try {
    const { alert } = req.body;
    const url = `${CONFIG.n8n.url}/webhook-test/wazuh-test`;
    const r = await safeFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(alert),
    });
    const data = await r.json().catch(() => ({ status: r.status }));
    res.json({ success: r.ok, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/n8n/dashboard-analyze — trigger n8n dashboard-analyze webhook, return AI result
app.post("/api/n8n/dashboard-analyze", async (req, res) => {
  try {
    const { alert } = req.body;
    const url = `${CONFIG.n8n.url}/webhook/dashboard-analyze`;
    const r = await safeFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(alert),
      timeout: 60000, // AI analysis can take time
    });
    const data = await r.json().catch(() => ({ status: r.status, success: false }));
    res.json({ success: r.ok, ...data });
  } catch (err) {
    console.error("n8n dashboard-analyze error:", err.message);
    res.status(500).json({ error: err.message, success: false });
  }
});

// POST /api/n8n/generate-ai-report — trigger n8n Nexadashboard webhook to send AI report
app.post("/api/n8n/generate-ai-report", async (req, res) => {
  try {
    const { alert } = req.body;
    const url = `${CONFIG.n8n.url}/webhook-test/Nexadashboard`;
    const r = await safeFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(alert),
    });
    const data = await r.json().catch(() => ({ status: r.status }));
    res.json({ success: r.ok, data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/n8n/executions — recent n8n workflow executions
app.get("/api/n8n/executions", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    if (!CONFIG.n8n.apiKey) {
      return res.json({ executions: [], total: 0, note: "N8N_API_KEY not configured" });
    }
    const r = await safeFetch(`${CONFIG.n8n.url}/api/v1/executions?limit=${limit}&status=success,error,running`, {
      headers: { "X-N8N-API-KEY": CONFIG.n8n.apiKey, Accept: "application/json" },
      timeout: 10000,
    });
    const data = await r.json();
    const executions = (data.data || []).map(e => ({
      id: e.id,
      workflowId: e.workflowId,
      workflowName: e.workflowData?.name || "Unknown",
      status: e.status || (e.finished ? "success" : "running"),
      startedAt: e.startedAt,
      stoppedAt: e.stoppedAt,
      mode: e.mode,
    }));
    res.json({ executions, total: data.count || executions.length });
  } catch (err) {
    console.error("n8n executions error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/n8n/workflow — get workflow info
app.get("/api/n8n/workflow", async (req, res) => {
  try {
    if (!CONFIG.n8n.apiKey) {
      return res.json({ error: "N8N_API_KEY not configured" });
    }
    const r = await safeFetch(`${CONFIG.n8n.url}/api/v1/workflows?limit=10`, {
      headers: { "X-N8N-API-KEY": CONFIG.n8n.apiKey, Accept: "application/json" },
      timeout: 10000,
    });
    const data = await r.json();
    const workflows = (data.data || []).map(w => ({
      id: w.id,
      name: w.name,
      active: w.active,
      nodes: w.nodes?.length || 0,
      updatedAt: w.updatedAt,
      createdAt: w.createdAt,
    }));
    res.json({ workflows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════════════════════════
//  AI CHAT PROXY — Routes frontend requests to Google Gemini API
// ══════════════════════════════════════════════════════════════════
// POST /api/chat — proxy to n8n AI Agent
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, system } = req.body;
    
    // Get the last user message
    const lastUserMsg = messages && messages.length > 0 
      ? messages[messages.length - 1].content 
      : "Hello";
      
    // Send to n8n Chat Trigger Webhook
    // Note: The webhook ID comes from the 'AI agent chat' workflow in n8n
    const url = `${CONFIG.n8n.url}/webhook/4c323f9e-59dd-47f4-ab49-30205f00890f`;
    
    let text = "I couldn't process that request.";
    let usedN8n = false;

    try {
      const r = await safeFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sendMessage",
          sessionId: "dashboard-user",
          chatInput: lastUserMsg
        }),
        timeout: 10000
      });
      
      const textData = await r.text();
      let data = {};
      try { data = JSON.parse(textData); } catch (e) {}

      if (data.output) {
        text = data.output;
        usedN8n = true;
      } else if (data.text) {
        text = data.text;
        usedN8n = true;
      } else if (data.message === "Workflow was started") {
        console.log("n8n replied asynchronously. Falling back to Gemini.");
      }
    } catch (e) {
      console.log("n8n chat webhook failed:", e.message);
    }

    // Fallback to Gemini directly if n8n is unavailable or async
    if (!usedN8n && CONFIG.gemini.apiKey) {
      console.log("Using Gemini API directly...");
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${CONFIG.gemini.apiKey}`;
      const payload = {
        systemInstruction: {
          parts: [{ text: system || "You are a helpful SOC assistant." }]
        },
        contents: messages.map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }))
      };

      try {
        const geminiR = await nodeFetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const geminiData = await geminiR.json();
        
        if (geminiData.candidates && geminiData.candidates.length > 0) {
          text = geminiData.candidates[0].content.parts[0].text;
        } else {
          console.error("Gemini error:", JSON.stringify(geminiData));
          text = "Gemini API error: " + (geminiData.error?.message || "Unknown error");
        }
      } catch (e) {
        console.error("Gemini fallback failed:", e.message);
        text = "Backend error reaching Gemini.";
      }
    }

    return res.json({
      id: `chat-${Date.now()}`,
      type: "message",
      role: "assistant",
      content: [{ type: "text", text }],
      model: usedN8n ? "n8n-agent" : "gemini-2.5-flash",
      stop_reason: "end_turn",
      usage: { input_tokens: 0, output_tokens: 0 }
    });
  } catch (err) {
    console.error("Chat proxy error:", err.message);
    res.status(500).json({ error: err.message });
  }
});
// ══════════════════════════════════════════════════════════════════
//  AI REPORTS WEBHOOK & NOTIFICATIONS
//  Primary storage: Elasticsearch index "nexasoc-ai-reports"
//  Fallback: in-memory array (survives ES outages within the session)
// ══════════════════════════════════════════════════════════════════
const AI_REPORTS_INDEX = "nexasoc-ai-reports";
const aiReports = []; // in-memory fallback

async function ensureAiReportsIndex() {
  try {
    const r = await safeFetch(`${CONFIG.elasticsearch.url}/${AI_REPORTS_INDEX}`, {
      headers: esHeaders(),
    });
    if (r.status === 404) {
      await safeFetch(`${CONFIG.elasticsearch.url}/${AI_REPORTS_INDEX}`, {
        method: "PUT",
        headers: esHeaders(),
        body: JSON.stringify({
          mappings: {
            properties: {
              id:        { type: "keyword" },
              timestamp: { type: "date" },
              title:     { type: "text" },
              summary:   { type: "text" },
              severity:  { type: "keyword" },
              alert_id:  { type: "keyword" },
            },
          },
        }),
      });
      console.log(`Created ES index: ${AI_REPORTS_INDEX}`);
    }
  } catch (e) {
    console.warn("Could not ensure AI reports index:", e.message);
  }
}
if (process.env.NODE_ENV !== 'test') {
  ensureAiReportsIndex();
}

// POST /api/webhook/ai-report — receives an AI report from n8n or other agent
app.post("/api/webhook/ai-report", async (req, res) => {
  try {
    const report = {
      id: `rep-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...req.body,
    };

    // Persist to Elasticsearch
    try {
      await safeFetch(`${CONFIG.elasticsearch.url}/${AI_REPORTS_INDEX}/_doc/${report.id}`, {
        method: "PUT",
        headers: esHeaders(),
        body: JSON.stringify(report),
      });
    } catch (esErr) {
      console.warn("ES write failed, storing in memory only:", esErr.message);
      aiReports.unshift(report);
      if (aiReports.length > 100) aiReports.pop();
    }

    res.json({ success: true, id: report.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/ai-reports?size=50&from=0 — retrieve AI reports from ES (fallback: memory)
app.get("/api/ai-reports", async (req, res) => {
  const size = parseInt(req.query.size) || 50;
  const from = parseInt(req.query.from) || 0;

  try {
    const r = await safeFetch(`${CONFIG.elasticsearch.url}/${AI_REPORTS_INDEX}/_search`, {
      method: "POST",
      headers: esHeaders(),
      body: JSON.stringify({
        size,
        from,
        sort: [{ timestamp: { order: "desc" } }],
        query: { match_all: {} },
      }),
    });

    if (!r.ok) throw new Error(`ES returned ${r.status}`);
    const data = await r.json();
    const reports = (data.hits?.hits || []).map((h) => h._source);
    return res.json({ reports, total: data.hits?.total?.value || reports.length, source: "elasticsearch" });
  } catch (esErr) {
    console.warn("ES read failed, returning in-memory reports:", esErr.message);
    res.json({ reports: aiReports, total: aiReports.length, source: "memory" });
  }
});

// ══════════════════════════════════════════════════════════════════
//  START SERVER
// ══════════════════════════════════════════════════════════════════
export { app };

if (process.env.NODE_ENV !== 'test') {
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`\n╔══════════════════════════════════════════╗`);
    console.log(`║   NexaSOC API Gateway — Port ${PORT}        ║`);
    console.log(`╠══════════════════════════════════════════╣`);
    console.log(`║  ES:      ${CONFIG.elasticsearch.url}  ║`);
    console.log(`║  TheHive: ${CONFIG.thehive.url}        ║`);
    console.log(`║  MISP:    ${CONFIG.misp.url}     ║`);
    console.log(`║  Cortex:  ${CONFIG.cortex.url}        ║`);
    console.log(`╚══════════════════════════════════════════╝\n`);
  });
}
