import 'server-only';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { AiConfig, KidProfile, VzPublicState, VzStore } from './types';

/**
 * Vickyzomine Classroom settings live in one JSON file on this computer:
 * <data dir>/vz/settings.json (Docker: the openmaic-data volume). The API key never
 * leaves the server; the browser only gets VzPublicState.
 */
const DIR = process.env.VZ_DATA_DIR || path.join(process.cwd(), 'data', 'vz');
const FILE = path.join(DIR, 'settings.json');

const EMPTY: VzStore = { version: 1, kids: [] };

export function readStore(): VzStore {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8')) as VzStore;
    return { ...EMPTY, ...raw, kids: Array.isArray(raw.kids) ? raw.kids : [] };
  } catch {
    return { ...EMPTY };
  }
}

export function writeStore(store: VzStore): void {
  fs.mkdirSync(DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FILE);
}

export function helperUrl(): string {
  return (process.env.VZ_HELPER_URL || 'http://127.0.0.1:8796').replace(/\/+$/, '');
}

export function isConfigured(ai: AiConfig | undefined): boolean {
  if (!ai) return false;
  if (ai.mode === 'api') return Boolean(ai.baseUrl && ai.model);
  return ai.mode === 'chatgpt' || ai.mode === 'claude';
}

export function publicState(store = readStore()): VzPublicState {
  const ai = store.ai;
  return {
    configured: isConfigured(ai),
    ai: ai
      ? {
          mode: ai.mode,
          baseUrl: ai.baseUrl,
          model: ai.model,
          cliModel: ai.cliModel,
          updatedAt: ai.updatedAt,
          hasApiKey: Boolean(ai.apiKey),
          apiKeyHint: ai.apiKey ? `…${ai.apiKey.slice(-4)}` : undefined,
        }
      : undefined,
    kids: store.kids,
    activeKidId: store.activeKidId ?? store.kids[0]?.id,
    helperUrl: helperUrl(),
  };
}

export function activeKid(store = readStore()): KidProfile | undefined {
  return store.kids.find((k) => k.id === store.activeKidId) ?? store.kids[0];
}

export function newId(): string {
  return crypto.randomBytes(6).toString('hex');
}

/** Shared secret between this server and the host helper (set by the start script). */
export function helperToken(): string {
  return process.env.VZ_HELPER_TOKEN || '';
}

/** Key the classroom's own model provider uses to call /api/vz/v1 (set in .env.local). */
export function internalKey(): string {
  return process.env.VZ_INTERNAL_KEY || '';
}
