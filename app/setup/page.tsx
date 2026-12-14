'use client';

import { useCallback, useEffect, useState } from 'react';

import { CheckCircle2, ExternalLink, KeyRound, Loader2, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { StepDots, VzBackdrop, Wordmark } from '@/components/vz/brand';
import { ChatGPTPlanAccount } from '@/components/settings/chatgpt-plan-account';
import { ClaudePlanPanel } from '@/components/vz/claude-plan';
import type { ProviderFields } from '@/components/settings/server-settings';
import {
  API_PROVIDER_ID,
  applyChange,
  CHATGPT_PROVIDER_ID,
  getState,
  saveMode,
  SUBSCRIPTION_PROVIDER_ID,
  selectLessonModel,
  verifyModel,
} from '@/lib/vz/client';
import type { AiMode, VzPublicState } from '@/lib/vz/types';

const API_PRESETS = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-5.5', keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'gemini', label: 'Google Gemini (free tier)', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.8-flash', keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-3.8-flash', keyUrl: 'https://openrouter.ai/keys' },
  { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-v4-pro', keyUrl: 'https://platform.deepseek.com/api_keys' },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile', keyUrl: 'https://console.groq.com/keys' },
  { id: 'ollama', label: 'Ollama (on this computer, free)', baseUrl: 'http://host.docker.internal:11434/v1', model: 'qwen3:8b', keyUrl: 'https://ollama.com/download' },
  { id: 'custom', label: 'Other OpenAI-compatible endpoint', baseUrl: '', model: '', keyUrl: '' },
] as const;


const OPTIONS: { mode: AiMode; title: string; badge?: string; body: string; icon: string }[] = [
  { mode: 'chatgpt', title: 'ChatGPT subscription', badge: 'Easiest', body: 'Plus or Pro. Sign in with your ChatGPT account, nothing to install.', icon: '🟢' },
  { mode: 'claude', title: 'Claude subscription', body: 'Pro or Max. Sign in with your Claude account (through Claude Code on this computer).', icon: '🟠' },
  { mode: 'api', title: 'API key', body: 'OpenAI, Gemini, OpenRouter, DeepSeek, Groq, Ollama or any OpenAI-compatible endpoint.', icon: '🔑' },
];


function Cmd({ children }: { children: string }) {
  return (
    <code className="mt-1 block rounded-md bg-slate-900 px-3 py-2 font-mono text-[12px] text-slate-100 dark:bg-black/60">{children}</code>
  );
}

export default function SetupPage() {
  const [state, setState] = useState<VzPublicState | null>(null);
  const [mode, setMode] = useState<AiMode>('chatgpt');
  const [claudeModel, setClaudeModel] = useState('claude-sonnet');
  const [preset, setPreset] = useState<(typeof API_PRESETS)[number]>(API_PRESETS[0]);
  const [baseUrl, setBaseUrl] = useState<string>(API_PRESETS[0].baseUrl);
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState<string>(API_PRESETS[0].model);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    getState()
      .then((s) => {
        setState(s);
        if (s.ai?.mode) setMode(s.ai.mode);
        if (s.ai?.mode === 'api') {
          setBaseUrl(s.ai.baseUrl ?? '');
          setModel(s.ai.model ?? '');
          setPreset(API_PRESETS.find((p) => p.baseUrl === s.ai?.baseUrl) ?? API_PRESETS[API_PRESETS.length - 1]);
        }
        if (s.ai?.mode === 'claude' && s.ai.cliModel) setClaudeModel(s.ai.cliModel);
      })
      .catch(() => setState({ configured: false, kids: [], helperUrl: '' }));
  }, []);




  const finish = useCallback(() => {
    setDone(true);
    setTimeout(() => window.location.assign(state && state.kids.length > 0 ? '/' : '/onboarding'), 900); // full load: the home page re-reads the new model setup
  }, [state]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      finish();
    } catch (e) {
      setError((e as Error).message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const connectCodex = () =>
    run(async () => {
      await selectLessonModel(SUBSCRIPTION_PROVIDER_ID, 'chatgpt-codex');
      await verifyModel(SUBSCRIPTION_PROVIDER_ID, 'chatgpt-codex');
      await saveMode({ mode: 'chatgpt', cliModel: 'chatgpt-codex' });
    });

  const connectApi = () =>
    run(async () => {
      if (!baseUrl.trim() || !model.trim()) throw new Error('Fill in the endpoint and the model name');
      if (!apiKey.trim() && preset.id !== 'ollama' && !state?.ai?.hasApiKey) throw new Error('Paste your API key');
      await applyChange({
        kind: 'provider',
        id: API_PROVIDER_ID,
        preset: 'openai-compatible',
        baseUrl: baseUrl.trim(),
        models: [model.trim()],
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : preset.id === 'ollama' ? { apiKey: 'ollama' } : {}),
      });
      await selectLessonModel(API_PROVIDER_ID, model.trim());
      await verifyModel(API_PROVIDER_ID, model.trim());
      await saveMode({ mode: 'api', baseUrl: baseUrl.trim(), model: model.trim() });
    });

  /** Called by OpenMAIC's ChatGPT card after sign-in with the account's model list. */
  const saveChatGPT = async (fields: ProviderFields) => {
    await applyChange({ kind: 'provider', id: CHATGPT_PROVIDER_ID, preset: CHATGPT_PROVIDER_ID, models: fields.models ?? null });
    const models = fields.models ?? [];
    const pick =
      models.find((m) => /^gpt-[\d.]+$/.test(m)) ?? models.find((m) => /mini/.test(m)) ?? models[0];
    if (pick) {
      await selectLessonModel(CHATGPT_PROVIDER_ID, pick);
      await saveMode({ mode: 'chatgpt', model: pick });
      finish();
    }
  };

  const steps = ['Connect AI', 'Your child', 'Start learning'];

  return (
    <VzBackdrop>
      <div className="mx-auto flex min-h-[100dvh] max-w-3xl flex-col px-4 py-8 md:py-12">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Wordmark size="sm" />
          <StepDots step={0} labels={steps} />
        </header>

        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Vanakkam! Let&apos;s connect your AI 👋</h1>
        <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
          Your child&apos;s teacher, classmates and quizzes are made by an AI you already have. Pick one. You can change it any time from
          the menu next to your child&apos;s name → AI setup. Your settings and your child&apos;s profile stay on this computer; only lesson
          requests go to the AI you pick.
        </p>

        <div className="mt-6 grid gap-3 md:grid-cols-3">
          {OPTIONS.map((o) => (
            <button
              key={o.mode}
              type="button"
              onClick={() => {
                setMode(o.mode);
                setError('');
              }}
              className={cn(
                'rounded-2xl border p-4 text-left transition-all',
                'bg-white/80 hover:border-violet-400 dark:bg-white/[0.03]',
                mode === o.mode
                  ? 'border-violet-500 ring-2 ring-violet-500/30'
                  : 'border-slate-200 dark:border-white/10',
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl">{o.icon}</span>
                {o.badge && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {o.badge}
                  </span>
                )}
              </div>
              <div className="mt-3 font-semibold">{o.title}</div>
              <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">{o.body}</div>
            </button>
          ))}
        </div>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          {mode === 'chatgpt' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-semibold">Sign in with ChatGPT</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Click <b>Continue with ChatGPT</b>, approve in the new tab, and come back here. Lessons then use your ChatGPT plan&apos;s
                  allowance. OpenAI offers this for open-source apps as a preview.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                <ChatGPTPlanAccount save={saveChatGPT} />
              </div>
              <details className="text-sm text-slate-600 dark:text-slate-400">
                <summary className="cursor-pointer select-none">Sign-in not working? Use the Codex app instead</summary>
                <div className="mt-2 space-y-2">
                  <p>If you have the Codex CLI signed in with ChatGPT on this computer, the classroom can use it:</p>
                  <Cmd>npm install -g @openai/codex</Cmd>
                  <Cmd>codex login</Cmd>
                  <Button size="sm" variant="outline" disabled={busy} onClick={connectCodex}>
                    {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Terminal className="mr-2 h-4 w-4" />}
                    Test Codex & continue
                  </Button>
                </div>
              </details>
            </div>
          )}

          {mode === 'claude' && (
            <ClaudePlanPanel
              initialModel={claudeModel}
              onConnected={async (m) => {
                setClaudeModel(m);
                setState(await getState());
                finish();
              }}
            />
          )}

          {mode === 'api' && (
            <div className="space-y-4">
              <div>
                <h2 className="font-semibold">Use an API key</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Works with any service that speaks the OpenAI API. Your key is stored encrypted on this computer and only sent to the
                  endpoint below.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {API_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPreset(p);
                      if (p.id !== 'custom') {
                        setBaseUrl(p.baseUrl);
                        setModel(p.model);
                      }
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1 text-sm',
                      preset.id === p.id ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300' : 'border-slate-200 dark:border-white/10',
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-3">
                <label className="grid gap-1 text-sm">
                  <span className="font-medium">Endpoint (base URL)</span>
                  <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="flex items-center justify-between font-medium">
                    API key
                    {preset.keyUrl && (
                      <a href={preset.keyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-violet-600 hover:underline dark:text-violet-400">
                        Get a key <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </span>
                  <Input
                    type="password"
                    autoComplete="off"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={state?.ai?.hasApiKey ? `Saved (${state.ai.apiKeyHint}). Leave empty to keep it.` : preset.id === 'ollama' ? 'Not needed for Ollama' : 'sk-…'}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium">Model name</span>
                  <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-5.5" />
                  <span className="text-xs text-slate-500">A fast, capable chat model works best. You can change it later.</span>
                </label>
              </div>
              <Button onClick={connectApi} disabled={busy} className="bg-violet-600 text-white hover:bg-violet-500">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
                Test & continue
              </Button>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </div>
          )}
          {done && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" /> Connected! Taking you to the next step…
            </div>
          )}
        </section>

        {state?.configured && !done && (
          <button type="button" onClick={() => window.location.assign(state.kids.length ? '/' : '/onboarding')} className="mt-4 self-start text-sm text-slate-500 hover:underline">
            Keep my current AI ({state.ai?.mode === 'api' ? state.ai.model : state.ai?.mode}) and continue →
          </button>
        )}

        <footer className="mt-auto pt-10 text-center text-xs text-slate-400">
          Vickyzomine AI Classroom · built on OpenMAIC (open source, MIT) · profiles stay on this computer
        </footer>
      </div>
    </VzBackdrop>
  );
}
