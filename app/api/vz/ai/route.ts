import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { publicState, readStore, writeStore } from '@/lib/vz/store';

export const runtime = 'nodejs';

const body = z.object({
  mode: z.enum(['chatgpt', 'claude', 'api']),
  baseUrl: z.string().url().optional(),
  model: z.string().min(1).max(200).optional(),
  cliModel: z.string().max(100).optional(),
});

/**
 * POST /api/vz/ai — remember which way the AI is connected. The model itself is set in
 * OpenMAIC's own model settings (keys are stored there, encrypted), so no key comes here.
 */
export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid settings' }, { status: 400 });
  const store = readStore();
  store.ai = { ...parsed.data, updatedAt: new Date().toISOString() };
  writeStore(store);
  return NextResponse.json(publicState(store));
}
