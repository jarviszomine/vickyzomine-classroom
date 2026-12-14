'use client';
/**
 * Browser helpers for Vickyzomine Classroom's Setup and Onboarding pages.
 * The AI connection is written into OpenMAIC's own model settings (/api/model-config),
 * which store keys encrypted on the server; /api/vz/* only keeps kid profiles and the
 * chosen mode.
 */
import type { AiMode, KidProfile, VzPublicState } from './types';

export const API_PROVIDER_ID = 'my-ai';
export const SUBSCRIPTION_PROVIDER_ID = 'subscription';
export const CHATGPT_PROVIDER_ID = 'chatgpt-plan';

async function json<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      (data as { error?: { message?: string } | string }).error &&
      (typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : (data as { error: { message?: string } }).error.message);
    throw new Error(msg || `Request failed (${res.status})`);
  }
  return data as T;
}

export const getState = () => fetch('/api/vz/state', { cache: 'no-store' }).then(json<VzPublicState>);

export interface HelperHealth {
  reachable: boolean;
  error?: string;
  claude?: { installed: boolean; loggedIn: boolean; detail?: string };
  codex?: { installed: boolean; loggedIn: boolean; detail?: string };
  tokenSet?: boolean;
}
export const getHelper = () => fetch('/api/vz/helper', { cache: 'no-store' }).then(json<HelperHealth>);

export const startCliLogin = (cli: 'claude' | 'codex') =>
  fetch('/api/vz/helper', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cli }) }).then(
    async (r) => {
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error?.message || `HTTP ${r.status}`);
      return d as { started: boolean };
    },
  );

export const saveMode = (body: { mode: AiMode; baseUrl?: string; model?: string; cliModel?: string }) =>
  fetch('/api/vz/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(
    json<VzPublicState>,
  );

export const saveKid = (kid: Partial<KidProfile>) =>
  fetch('/api/vz/kids', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(kid) }).then(
    json<VzPublicState>,
  );
export const switchKid = (activeKidId: string) =>
  fetch('/api/vz/kids', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ activeKidId }) }).then(
    json<VzPublicState>,
  );
export const deleteKid = (id: string) =>
  fetch(`/api/vz/kids?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).then(json<VzPublicState>);

// ---------- OpenMAIC model settings ----------
interface ModelConfigView {
  revision: number | null;
  providers: { id: string; preset: string; models?: string[] }[];
}
type Change =
  | { kind: 'slots'; set?: Record<string, string | null>; clear?: string[] }
  | { kind: 'provider'; id: string; preset: string; apiKey?: string; baseUrl?: string | null; models?: string[] | null }
  | { kind: 'remove-provider'; id: string };

export const getModelConfig = () => fetch('/api/model-config', { cache: 'no-store' }).then(json<ModelConfigView>);

/** Apply one settings change against the latest revision (retries once on a conflict). */
export async function applyChange(change: Change): Promise<ModelConfigView> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const view = await getModelConfig();
    const res = await fetch('/api/model-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision: view.revision, change }),
    });
    if (res.status === 409 && attempt === 0) continue;
    return json<ModelConfigView>(res);
  }
  throw new Error('Settings changed while saving; please try again');
}

/** Use this model for every lesson step (all course slots follow "llm"). */
export const selectLessonModel = (providerId: string, modelId: string) =>
  applyChange({ kind: 'slots', set: { llm: `${providerId}:${modelId}` } });

/** Ask the server to send a tiny test request through a saved provider. */
export async function verifyModel(providerId: string, modelId: string): Promise<void> {
  const res = await fetch('/api/verify-model', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: providerId, model: modelId }),
  });
  const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
  if (!res.ok || data.success === false) throw new Error(data.error || data.message || `Test failed (${res.status})`);
}
