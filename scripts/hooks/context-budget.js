#!/usr/bin/env node
'use strict';
//
// UserPromptSubmit hook (Subsystem 10: Context Lifecycle) — the context-budget
// rule. Keeps the context window under a threshold (default 50%); once crossed,
// injects a reminder (via hookSpecificOutput.additionalContext) to hand off to a
// fresh agent instead of growing this context further.
//
// USED tokens: read from the transcript's most recent usage record
// (input + cache_read + cache_creation = the prompt the model actually read ≈
// live context size). Falls back to a byte estimate only if usage is absent.
//
// WINDOW size is aligned to the model, but the runtime extended-context
// selection ("[1m]") is NOT recorded in the transcript model field (it logs as
// the base id, e.g. "claude-opus-4-8"). So resolution order is:
//   1. CONTEXT_WINDOW_TOKENS env  (declare your runtime window — set per project
//      in .claude/settings.json; this is how a 1M setup is expressed)
//   2. model id contains "1m"     -> 1,000,000
//   3. otherwise                  -> 200,000 (standard Claude window)
// Budget percent: CONTEXT_BUDGET_PERCENT (default 50).

const fs = require('fs');

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch (e) { return ''; }
}

let payload = {};
try { payload = JSON.parse(readStdin() || '{}'); } catch (e) {}

const tp = payload.transcript_path;
if (!tp || !fs.existsSync(tp)) process.exit(0);

let raw = '';
try { raw = fs.readFileSync(tp, 'utf8'); } catch (e) { process.exit(0); }

// Walk the transcript: keep the latest model id and the latest usage record.
let model = payload.model || '';
let usage = null;
for (const line of raw.split('\n')) {
  if (!line.trim()) continue;
  let j;
  try { j = JSON.parse(line); } catch (e) { continue; }
  const msg = j.message || j;
  if (msg.model) model = msg.model;
  if (msg.usage && typeof msg.usage.input_tokens === 'number') usage = msg.usage;
}

let usedTokens;
if (usage) {
  usedTokens =
    (usage.input_tokens || 0) +
    (usage.cache_read_input_tokens || 0) +
    (usage.cache_creation_input_tokens || 0);
} else {
  usedTokens = Math.floor(Buffer.byteLength(raw, 'utf8') / 4); // rough fallback
}

function windowForModel(m) {
  const env = parseInt(process.env.CONTEXT_WINDOW_TOKENS || '', 10);
  if (Number.isFinite(env) && env > 0) return env;
  return /1m/.test(String(m).toLowerCase()) ? 1000000 : 200000;
}

const WINDOW = windowForModel(model);
const PCT = parseInt(process.env.CONTEXT_BUDGET_PERCENT || '50', 10) || 50;
const threshold = Math.floor((WINDOW * PCT) / 100);
if (usedTokens < threshold) process.exit(0);

const usedPct = Math.floor((usedTokens * 100) / WINDOW);
const msg =
  `⚠️ Context budget exceeded: ~${usedPct}% of the ~${WINDOW.toLocaleString()}-token ` +
  `window used (${usedTokens.toLocaleString()} tokens; model: ${model || 'unknown'}). Project rule ` +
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
