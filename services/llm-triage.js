import {REPORT_CATEGORIES} from "../lib/report-rules.js";
import {normalizeTriageResult, ruleBasedTriage, SEVERITY_LEVELS} from "../lib/triage.js";

export function activeLlmProvider(env = process.env) {
  if (env.GEMINI_API_KEY) return "gemini";
  if (env.OPENAI_API_KEY) return "openai";
  return "rule-based";
}

function buildPrompt(report, mediaCount) {
  const categories = REPORT_CATEGORIES.map(c => c.label).join(", ");
  const severities = SEVERITY_LEVELS.join(", ");
  return [
    "You are assisting a NYC 311 operations coordinator. Return strict JSON only with keys:",
    "summary (1 sentence <= 200 chars), suggestedCategory (one of: " + categories + "),",
    "suggestedSeverity (one of: " + severities + "), reasons (array of up to 3 short strings).",
    "Do not invent facts or addresses not in the report.",
    `Category chosen by resident: ${report.category}`,
    `Approximate borough: ${report.borough}`,
    `Address label: ${report.addressLabel || "none"}`,
    `Attachments count: ${mediaCount}`,
    `Description: ${report.description}`,
  ].join("\n");
}

function extractJsonObject(text) {
  const match = String(text || "").match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

export async function generateCivicTriage(report, mediaCount = 0, env = process.env) {
  const provider = activeLlmProvider(env);
  if (provider === "rule-based") {
    return ruleBasedTriage(report, mediaCount);
  }

  try {
    if (provider === "gemini") {
      const endpoint =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
        encodeURIComponent(env.GEMINI_API_KEY);
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          contents: [{parts: [{text: buildPrompt(report, mediaCount)}]}],
          generationConfig: {responseMimeType: "application/json", temperature: 0.2},
        }),
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const payload = await res.json();
      const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const parsed = extractJsonObject(text);
      if (parsed) {
        return normalizeTriageResult(
          parsed,
          report,
          "llm-gemini",
          "AI-assisted suggestion (Gemini) — requires human authority review.",
        );
      }
    }

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          response_format: {type: "json_object"},
          messages: [{role: "user", content: buildPrompt(report, mediaCount)}],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const payload = await res.json();
      const text = payload?.choices?.[0]?.message?.content || "";
      const parsed = extractJsonObject(text);
      if (parsed) {
        return normalizeTriageResult(
          parsed,
          report,
          "llm-openai",
          "AI-assisted suggestion (OpenAI) — requires human authority review.",
        );
      }
    }
  } catch {
    // Fall back transparently to deterministic rule-based triage without failing the request.
  }

  return ruleBasedTriage(report, mediaCount);
}
