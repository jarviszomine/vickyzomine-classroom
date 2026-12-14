#!/usr/bin/env node
/**
 * Vickyzomine Classroom helper — lets the classroom use YOUR OWN AI subscription.
 *
 * It runs on your computer (not in Docker) and answers OpenAI-style chat requests by
 * calling the official command-line tools you are already signed in to:
 *   - Claude subscription  -> Claude Code CLI  (`claude`, sign in with `claude` once)
 *   - ChatGPT subscription -> Codex CLI        (`codex`,  sign in with `codex login` once)
 * The classroom never sees your password; the CLIs use their own saved sign-in.
 *
 * No dependencies: plain Node 18+. Started for you by start.command / start.sh / start.ps1.
 *   VZ_HELPER_PORT   (default 8796)
 *   VZ_HELPER_HOST   (default 0.0.0.0 so the Docker container can reach it)
 *   VZ_HELPER_TOKEN  (required for chat requests; the start script generates one)
 */
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

const PORT = Number(process.env.VZ_HELPER_PORT || 8796);
const HOST = process.env.VZ_HELPER_HOST || '0.0.0.0';
const TOKEN = process.env.VZ_HELPER_TOKEN || '';
const PARALLEL = Number(process.env.VZ_HELPER_PARALLEL || 3);
const IS_WIN = process.platform === 'win32';

/** Model ids the classroom can pick, and which CLI + model alias each one uses. */
const MODELS = {
  'claude-sonnet': { cli: 'claude', model: 'sonnet' },
  'claude-opus': { cli: 'claude', model: 'opus' },
  'claude-haiku': { cli: 'claude', model: 'haiku' },
  'chatgpt-codex': { cli: 'codex', model: '' },
};

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- CLI discovery ----------
function which(name) {
  const r = spawnSync(IS_WIN ? 'where' : 'which', [name], { encoding: 'utf8', shell: IS_WIN });
  const first = (r.stdout || '').split(/\r?\n/).find(Boolean);
  if (r.status === 0 && first) return first.trim();
  const extra = [
    path.join(os.homedir(), '.npm-global', 'bin', name),
    path.join(os.homedir(), '.local', 'bin', name),
    path.join(os.homedir(), '.claude', 'local', name),
    `/opt/homebrew/bin/${name}`,
    `/usr/local/bin/${name}`,
  ];
  return extra.find((p) => fs.existsSync(p)) || null;
}

function cleanEnv() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) {
    if (k.startsWith('CLAUDE_CODE_') || ['CLAUDECODE', 'ANTHROPIC_BASE_URL', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY'].includes(k))
      delete env[k];
  }
  return env;
}

let statusCache = { at: 0, value: null };
function cliStatus() {
  if (statusCache.value && Date.now() - statusCache.at < 15000) return statusCache.value;
  const claudePath = which('claude');
  const codexPath = which('codex');
  const claude = { installed: Boolean(claudePath), loggedIn: false, detail: '' };
  const codex = { installed: Boolean(codexPath), loggedIn: false, detail: '' };
  if (claudePath) {
    const r = spawnSync(claudePath, ['auth', 'status'], { encoding: 'utf8', env: cleanEnv(), timeout: 20000, shell: IS_WIN });
    try {
      const d = JSON.parse(r.stdout);
      claude.loggedIn = Boolean(d.loggedIn);
      claude.detail = d.authMethod || '';
    } catch {
      claude.detail = (r.stdout || r.stderr || '').trim().slice(0, 120);
      claude.loggedIn = /logged in/i.test(claude.detail) && !/not logged/i.test(claude.detail);
    }
  }
  if (codexPath) {
    const r = spawnSync(codexPath, ['login', 'status'], { encoding: 'utf8', env: cleanEnv(), timeout: 20000, shell: IS_WIN });
    const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
    codex.loggedIn = r.status === 0 && /logged in/i.test(out) && !/not logged/i.test(out);
    codex.detail = out.split('\n')[0].slice(0, 120);
  }
  const value = { claude, codex, claudePath, codexPath };
  statusCache = { at: Date.now(), value };
  return value;
}

// ---------- OpenAI request -> one prompt ----------
const textOf = (c) =>
  c == null ? '' : typeof c === 'string' ? c
    : c.map((p) => (p.type === 'text' ? p.text || '' : ['image_url', 'input_image', 'image'].includes(p.type) ? '[image omitted]' : '')).join('\n');

function build(req) {
  const sys = [];
  const convo = [];
  for (const m of req.messages || []) {
    if (m.role === 'system' || m.role === 'developer') { sys.push(textOf(m.content)); continue; }
    if (m.role === 'tool') { convo.push(`[TOOL RESULT for call ${m.tool_call_id || ''}]\n${textOf(m.content)}`); continue; }
    let t = textOf(m.content);
    for (const tc of m.tool_calls || []) t += `\n[YOU CALLED TOOL ${tc.function?.name} with ${tc.function?.arguments}]`;
    convo.push(`[${String(m.role).toUpperCase()}]\n${t}`);
  }
  const tools = (req.tools || []).filter((t) => t.type === 'function');
  const choice = req.tool_choice;
  const extra = [];
  const hasTools = tools.length > 0 && choice !== 'none';
  if (hasTools) {
    let specs = tools.map((t) => ({ name: t.function.name, description: t.function.description || '', parameters: t.function.parameters || {} }));
    const forced = choice === 'required' || typeof choice === 'object';
    if (typeof choice === 'object' && choice?.function?.name) specs = specs.filter((s) => s.name === choice.function.name).length ? specs.filter((s) => s.name === choice.function.name) : specs;
    extra.push(
      'You can call these tools:\n' + JSON.stringify(specs) +
      '\nTo call tools, reply with ONLY this JSON and nothing else: {"tool_calls":[{"name":"<tool>","arguments":{...}}]}' +
      (forced ? '\nYou MUST call a tool now.' : '\nIf no tool is needed, just answer normally.'),
    );
  }
  const rf = req.response_format || {};
  if (rf.type === 'json_schema')
    extra.push('Reply with ONLY valid JSON (no markdown fences, no prose) matching this JSON schema:\n' + JSON.stringify(rf.json_schema?.schema || {}));
  else if (rf.type === 'json_object') extra.push('Reply with ONLY a valid JSON object, no markdown fences, no prose.');
  let system = sys.filter(Boolean).join('\n\n') || 'You are a helpful assistant.';
  system += '\n\nYou are being used as a plain text-completion API. Answer the final message directly; do not mention tools you lack.';
  if (extra.length) system += '\n\n' + extra.join('\n\n');
  const prompt = convo.length === 1 && convo[0].startsWith('[USER]\n') ? convo[0].slice(7) : convo.join('\n\n') + '\n\n[ASSISTANT]\n';
  return { system, prompt, hasTools };
}

function parseTools(text) {
  let s = text.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  if (!s.includes('"tool_calls"')) return null;
  try {
    const d = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
    if (!Array.isArray(d.tool_calls) || !d.tool_calls.length) return null;
    return d.tool_calls.map((c) => ({
      id: 'call_' + crypto.randomBytes(6).toString('hex'),
      type: 'function',
      function: { name: c.name, arguments: JSON.stringify(c.arguments || {}) },
    }));
  } catch { return null; }
}

// ---------- running the CLIs ----------
let running = 0;
const queue = [];
const slot = () => new Promise((res) => { if (running < PARALLEL) { running++; res(); } else queue.push(res); });
const release = () => { const n = queue.shift(); if (n) n(); else running--; };

function run(cmd, args, input, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { env: cleanEnv(), cwd: opts.cwd || os.tmpdir(), shell: IS_WIN, windowsHide: true });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); reject(new Error('timed out after 15 minutes')); }, 15 * 60 * 1000);
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err }); });
    p.stdin.end(input);
  });
}

async function runClaude(model, system, prompt) {
  const { claudePath } = cliStatus();
  if (!claudePath) throw new Error('Claude Code CLI not found. Install it and sign in: npm install -g @anthropic-ai/claude-code, then run `claude` once.');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vz-'));
  const sp = path.join(tmp, 'system.txt');
  fs.writeFileSync(sp, system);
  try {
    const r = await run(claudePath, ['-p', '--output-format', 'json', '--model', model, '--tools', '', '--strict-mcp-config',
      '--setting-sources', '', '--no-session-persistence', '--system-prompt-file', sp], prompt, { cwd: tmp });
    let d;
    try { d = JSON.parse(r.out); } catch { throw new Error(`claude exited ${r.code}: ${(r.err || r.out).slice(-400)}`); }
    if (d.is_error) throw new Error(String(d.result).slice(0, 400));
    const u = d.usage || {};
    return { text: d.result || '', usage: { in: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), out: u.output_tokens || 0 } };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

async function runCodex(system, prompt) {
  const { codexPath } = cliStatus();
  if (!codexPath) throw new Error('Codex CLI not found. Install it and sign in: npm install -g @openai/codex, then run `codex login`.');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vz-'));
  const last = path.join(tmp, 'last.txt');
  try {
    const input = `<instructions>\n${system}\n</instructions>\n\n${prompt}`;
    const r = await run(codexPath, ['exec', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--ignore-rules',
      '-s', 'read-only', '-C', tmp, '-o', last, '-'], input, { cwd: tmp });
    if (!fs.existsSync(last)) throw new Error(`codex exited ${r.code}: ${(r.err || r.out).slice(-400)}`);
    const text = fs.readFileSync(last, 'utf8');
    return { text, usage: { in: Math.round(input.length / 4), out: Math.round(text.length / 4) } };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---------- HTTP ----------
function send(res, code, obj) {
  const b = Buffer.from(JSON.stringify(obj));
  res.writeHead(code, { 'Content-Type': 'application/json', 'Content-Length': b.length });
  res.end(b);
}

function authorized(req) {
  if (!TOKEN) return false;
  const h = req.headers.authorization || '';
  const given = h.startsWith('Bearer ') ? h.slice(7) : '';
  const a = Buffer.from(given), b = Buffer.from(TOKEN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function chat(req, res, body) {
  const mid = body.model && MODELS[body.model] ? body.model : 'claude-sonnet';
  const target = MODELS[mid];
  const { system, prompt, hasTools } = build(body);
  await slot();
  const t0 = Date.now();
  let result;
  try {
    result = target.cli === 'claude' ? await runClaude(target.model, system, prompt) : await runCodex(system, prompt);
  } finally { release(); }
  log(`ok ${mid} ${((Date.now() - t0) / 1000).toFixed(1)}s in=${system.length + prompt.length} out=${result.text.length}`);
  const calls = hasTools ? parseTools(result.text) : null;
  const usage = { prompt_tokens: result.usage.in, completion_tokens: result.usage.out, total_tokens: result.usage.in + result.usage.out };
  const id = 'chatcmpl-' + crypto.randomBytes(8).toString('hex');
  const created = Math.floor(Date.now() / 1000);
  const finish = calls ? 'tool_calls' : 'stop';
  if (!body.stream) {
    const message = { role: 'assistant', content: calls ? null : result.text };
    if (calls) message.tool_calls = calls;
    return send(res, 200, { id, object: 'chat.completion', created, model: mid, choices: [{ index: 0, message, finish_reason: finish }], usage });
  }
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'close' });
  const ev = (delta, fin = null, extra = {}) =>
    res.write(`data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model: mid, choices: [{ index: 0, delta, finish_reason: fin }], ...extra })}\n\n`);
  ev({ role: 'assistant', content: '' });
  if (calls) ev({ tool_calls: calls.map((c, index) => ({ ...c, index })) });
  else for (let i = 0; i < result.text.length; i += 400) ev({ content: result.text.slice(i, i + 400) });
  ev({}, finish, { usage });
  res.end('data: [DONE]\n\n');
}

const loginStarted = { claude: 0, codex: 0 };

const server = http.createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0].replace(/\/+$/, '');
  try {
    if (req.method === 'GET' && (url === '' || url === '/health')) {
      const s = cliStatus();
      return send(res, 200, { ok: true, app: 'vickyzomine-helper', claude: s.claude, codex: s.codex, tokenSet: Boolean(TOKEN) });
    }
    if (!authorized(req)) return send(res, 401, { error: { message: 'Missing or wrong helper token', type: 'auth_error' } });
    // Starts the official CLI sign-in on this computer; it opens the provider's login page in the browser.
    if (req.method === 'POST' && (url === '/login/claude' || url === '/login/codex')) {
      const which_ = url.endsWith('claude') ? 'claude' : 'codex';
      const s = cliStatus();
      const bin = which_ === 'claude' ? s.claudePath : s.codexPath;
      if (!bin) return send(res, 409, { error: { message: `${which_} is not installed on this computer` } });
      const now = Date.now();
      if (loginStarted[which_] && now - loginStarted[which_] < 120000) return send(res, 200, { started: true, already: true });
      loginStarted[which_] = now;
      const args = which_ === 'claude' ? ['auth', 'login', '--claudeai'] : ['login'];
      const child = spawn(bin, args, { env: cleanEnv(), stdio: 'ignore', detached: !IS_WIN, shell: IS_WIN, windowsHide: true });
      child.on('error', (e) => log('login error', which_, e.message));
      child.on('exit', (code) => { log('login exit', which_, code); loginStarted[which_] = 0; statusCache = { at: 0, value: null }; });
      child.unref();
      setTimeout(() => { try { child.kill(); } catch {} }, 300000); // give up after 5 minutes
      statusCache = { at: 0, value: null };
      log('login started', which_);
      return send(res, 200, { started: true });
    }
    if (req.method === 'GET' && url.endsWith('/models'))
      return send(res, 200, { object: 'list', data: Object.keys(MODELS).map((id) => ({ id, object: 'model', owned_by: 'vickyzomine-helper' })) });
    if (req.method === 'POST' && url.endsWith('/chat/completions')) {
      let raw = '';
      for await (const c of req) { raw += c; if (raw.length > 20e6) throw new Error('request too large'); }
      return await chat(req, res, JSON.parse(raw || '{}'));
    }
    send(res, 404, { error: { message: 'not found' } });
  } catch (e) {
    log('ERR', url, e.message);
    if (!res.headersSent) send(res, 500, { error: { message: e.message, type: 'helper_error' } });
    else res.end();
  }
});

if (!TOKEN) log('WARNING: VZ_HELPER_TOKEN is not set; chat requests will be refused. Start the app with the start script.');
server.listen(PORT, HOST, () => log(`Vickyzomine helper listening on ${HOST}:${PORT}`));
