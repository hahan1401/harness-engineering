#!/usr/bin/env node
'use strict';
//
// UserPromptSubmit hook (Subsystem 10: Context Lifecycle) — the context-budget
// rule. Keeps the context window under a threshold (default 50%); once crossed,
// injects a reminder (via hookSpecificOutput.additionalContext) to hand off to a
// fresh agent instead of growing this context further.
//
// The window size is ALIGNED TO THE ACTIVE MODEL (not hardcoded): the model id
// is read from the hook payload / transcript and mapped to its context window
// (1M for "[1m]" variants, 200k otherwise). Override with CONTEXT_WINDOW_TOKENS.
// Budget percent is CONTEXT_BUDGET_PERCENT (default 50).
//
// Token usage is ESTIMATED from transcript size (~4 bytes/token): a rough upper
// bound that overestimates after a compaction. A "wrap up" nudge, not a gauge.

const fs = require('fs');

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch (e) { return ''; }
}

let payload = {};
try { payload = JSON.parse(readStdin() || '{}'); } catch (e) {}

const tp = payload.transcript_path;
if (!tp || !fs.existsSync(tp)) process.exit(0);

// Read the transcript: its byte size estimates tokens, and its lines carry the
// model id used this session (fall back to the payload's model field).
let raw = '';
try { raw = fs.readFileSync(tp, 'utf8'); } catch (e) { process.exit(0); }
const bytes = Buffer.byteLength(raw, 'utf8');

let model = payload.model || '';
if (!model) {
  for (const line of raw.split('\n')) {
    if (!line.trim()) continue;
    try {
      const j = JSON.parse(line);
      const m = j.model || (j.message && j.message.model);
      if (m) model = m; // keep the last one seen
    } catch (e) {}
  }
}

// Window aligned to the model. Env override wins; "[1m]"/"1m" => 1M, else 200k.
function windowForModel(m) {
  if (process.env.CONTEXT_WINDOW_TOKENS) {
    const n = parseInt(process.env.CONTEXT_WINDOW_TOKENS, 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return /1m/.test(String(m).toLowerCase()) ? 1000000 : 200000;
}

const WINDOW = windowForModel(model);
const PCT = parseInt(process.env.CONTEXT_BUDGET_PERCENT || '50', 10) || 50;

const estTokens = Math.floor(bytes / 4);
const threshold = Math.floor((WINDOW * PCT) / 100);
if (estTokens < threshold) process.exit(0);

const usedPct = Math.floor((estTokens * 100) / WINDOW);
const msg =
  `⚠️ Context budget exceeded: ~${usedPct}% of this model's ~${WINDOW.toLocaleString()}-token ` +
  `window used (estimated; model: ${model || 'unknown'}). Project rule ` +
  `(docs/context-lifecycle.md): at ${PCT}% stop adding work in this context. First flush ` +
  `durable state — claude-progress.md (State) and docs/memory.md (Memory) — then HAND OFF ` +
  `instead of continuing: invoke the \`handoff\` skill (compacts this conversation for a fresh ` +
  `agent) or compact and spawn a new agent. Do not keep growing this window.`;

process.stdout.write(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: msg },
  }),
);
process.exit(0);
