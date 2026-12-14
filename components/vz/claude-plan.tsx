'use client';

// Claude subscription: lessons are written by Claude Code on this computer, signed in with
// the parent's own Claude account (official sign-in, started through the local helper).
// Used on the first-run AI setup page and in Settings → Token Plan.

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CircleAlert, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  getHelper,
  getState,
  saveMode,
  selectLessonModel,
  startCliLogin,
  SUBSCRIPTION_PROVIDER_ID,
  verifyModel,
  type HelperHealth,
} from '@/lib/vz/client';

export const CLAUDE_MODELS = [
  { id: 'claude-sonnet', label: 'Sonnet', note: 'Recommended: fast and great at teaching' },
  { id: 'claude-opus', label: 'Opus', note: 'Most capable, slower, uses more of your limit' },
  { id: 'claude-haiku', label: 'Haiku', note: 'Fastest, lightest on your limit' },
];

export const CLAUDE_PLAN_ID = 'vz-claude-plan';

function StatusRow({ ok, label, hint }: { ok: boolean; label: string; hint?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      {ok ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
      ) : (
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
      )}
      <div className="min-w-0">
        <div className="text-slate-800 dark:text-slate-200">{label}</div>
        {!ok && hint && <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
      </div>
    </div>
  );
}

function Cmd({ children }: { children: string }) {
  return (
    <code className="mt-1 block rounded-md bg-slate-900 px-3 py-2 font-mono text-[12px] text-slate-100 dark:bg-black/60">
      {children}
    </code>
  );
}

/** Whether lessons currently use the Claude subscription (undefined while checking). */
export function useClaudePlanConnected(): boolean | undefined {
  const [connected, setConnected] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    Promise.all([getState(), getHelper()])
      .then(([s, h]) => alive && setConnected(s.ai?.mode === 'claude' && Boolean(h.claude?.loggedIn)))
      .catch(() => alive && setConnected(false));
    return () => {
      alive = false;
    };
  }, []);
  return connected;
}

export function ClaudePlanPanel({
  initialModel,
  actionLabel = 'Test & continue',
  onConnected,
}: {
  initialModel?: string;
  actionLabel?: string;
  onConnected?: (model: string) => void;
}) {
  const [helper, setHelper] = useState<HelperHealth | null>(null);
  const [checking, setChecking] = useState(false);
  const [model, setModel] = useState(initialModel || 'claude-sonnet');
  const [signingIn, setSigningIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const check = useCallback(() => {
    setChecking(true);
    getHelper()
      .then(setHelper)
      .catch((e) => setHelper({ reachable: false, error: String(e) }))
      .finally(() => setChecking(false));
  }, []);
  useEffect(() => check(), [check]);
  useEffect(() => {
    if (initialModel) setModel(initialModel);
  }, [initialModel]);

  const signIn = async () => {
    setError('');
    setSigningIn(true);
    try {
      await startCliLogin('claude');
      // Watch for the sign-in to finish (up to 5 minutes).
      for (let i = 0; i < 100; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const h = await getHelper().catch(() => null);
        if (h?.claude?.loggedIn) {
          setHelper(h);
          return;
        }
      }
      setError('Did not see a sign-in yet. Finish it in the browser tab, then click Check again.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSigningIn(false);
    }
  };

  const connect = async () => {
    setError('');
    setBusy(true);
    try {
      await selectLessonModel(SUBSCRIPTION_PROVIDER_ID, model);
      await verifyModel(SUBSCRIPTION_PROVIDER_ID, model);
      await saveMode({ mode: 'claude', cliModel: model });
      setDone(true);
      onConnected?.(model);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Use your Claude subscription</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Claude Pro or Max. Lessons are written by Claude Code on this computer, signed in with your own Claude account. Your
            password never comes here.
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={check} disabled={checking}>
          {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Check again'}
        </Button>
      </div>
      <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
        {!helper ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking this computer…
          </div>
        ) : (
          <>
            <StatusRow
              ok={helper.reachable}
              label="Classroom helper is running"
              hint={
                <>
                  Start the classroom with the start script (start.command on Mac, start.bat on Windows, start.sh on Linux). It runs
                  the small helper that talks to Claude Code. Needs Node.js (nodejs.org).
                </>
              }
            />
            <StatusRow
              ok={Boolean(helper.claude?.installed)}
              label="Claude Code is installed"
              hint={
                <>
                  Open Terminal (Windows: PowerShell), paste this, press Enter, then click Check again:
                  <Cmd>npm install -g @anthropic-ai/claude-code</Cmd>
                </>
              }
            />
            <StatusRow
              ok={Boolean(helper.claude?.loggedIn)}
              label="Signed in with your Claude account"
              hint={
                helper.claude?.installed ? (
                  <div className="space-y-2">
                    <p>Click the button: the Claude sign-in page opens in your browser. Sign in, approve, then come back here.</p>
                    <Button size="sm" onClick={signIn} disabled={signingIn}>
                      {signingIn && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {signingIn ? 'Waiting for you to sign in…' : 'Sign in with Claude'}
                    </Button>
                  </div>
                ) : (
                  <>Install Claude Code first (above).</>
                )
              }
            />
          </>
        )}
      </div>
      <div>
        <div className="mb-2 text-sm font-medium">Model</div>
        <div className="grid gap-2 sm:grid-cols-3">
          {CLAUDE_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setModel(m.id)}
              className={cn(
                'rounded-xl border p-3 text-left text-sm',
                model === m.id ? 'border-violet-500 ring-2 ring-violet-500/20' : 'border-slate-200 dark:border-white/10',
              )}
            >
              <div className="font-semibold">{m.label}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">{m.note}</div>
            </button>
          ))}
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex items-center gap-3">
        <Button
          onClick={connect}
          disabled={busy || !helper?.reachable || !helper?.claude?.loggedIn}
          className="bg-violet-600 text-white hover:bg-violet-500"
        >
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {actionLabel}
        </Button>
        {done && !onConnected && <span className="text-sm text-emerald-600">Connected: lessons now use Claude.</span>}
      </div>
    </div>
  );
}
