import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const NEXASOC_API_URL = process.env.NEXASOC_API_URL || "http://localhost:4000";
const PROMPT_FILE     = path.join(__dirname, "..", "NEXASOC_REPORT_PROMPT.md");

if (!fs.existsSync(PROMPT_FILE)) {
  console.error(`Prompt file not found: ${PROMPT_FILE}`);
  process.exit(1);
}
const reportPrompt = fs.readFileSync(PROMPT_FILE, "utf-8");
console.log(`Loaded prompt (${reportPrompt.length} chars) from NEXASOC_REPORT_PROMPT.md`);

const webhookPayload = {
  title:    "NexaSOC Full Implementation Report",
  summary:  "Auto-generated technical implementation report covering architecture, backend, frontend, and security posture.",
  severity: "info",
  content:  reportPrompt,
  source:   "generate-report.mjs",
};

console.log(`\nPosting report to ${NEXASOC_API_URL}/api/webhook/ai-report ...`);

const res = await fetch(`${NEXASOC_API_URL}/api/webhook/ai-report`, {
  method:  "POST",
  headers: { "Content-Type": "application/json" },
  body:    JSON.stringify(webhookPayload),
});

if (res.ok) {
  const result = await res.json();
  console.log(`Report stored successfully — ID: ${result.id}`);
  console.log(`View it in the NexaSOC dashboard under the Bell icon.`);
} else {
  const err = await res.text();
  console.error(`Webhook POST failed (${res.status}): ${err}`);
  process.exit(1);
}
