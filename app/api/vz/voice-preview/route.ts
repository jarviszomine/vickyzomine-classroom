import { NextResponse } from 'next/server';
import { z } from 'zod';
import { PREVIEW_TEXT, VOICE_OPTIONS } from '@/lib/vz/voices';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const allowed = new Set([...VOICE_OPTIONS.female, ...VOICE_OPTIONS.male].map((v) => v.id));
const body = z.object({ voice: z.string(), text: z.string().trim().min(1).max(300).optional() });

/** POST /api/vz/voice-preview {voice, text?} — a short sample from the local voice service (mp3). */
export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success || !allowed.has(parsed.data.voice)) {
    return NextResponse.json({ error: 'unknown voice' }, { status: 400 });
  }
  const base = process.env.VZ_VOICE_URL;
  if (!base) return NextResponse.json({ error: 'The natural voice service is not set up' }, { status: 503 });
  try {
    const r = await fetch(`${base.replace(/\/+$/, '')}/audio/speech`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'kokoro',
        voice: parsed.data.voice,
        input: parsed.data.text ?? PREVIEW_TEXT,
        response_format: 'mp3',
        // Indian voices read English with English pronunciation (as in class).
        ...(/^h[fm]_/.test(parsed.data.voice) ? { lang_code: 'a' } : {}),
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) return NextResponse.json({ error: `voice service: HTTP ${r.status}` }, { status: 502 });
    return new NextResponse(await r.arrayBuffer(), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch (e) {
    return NextResponse.json({ error: `voice service unreachable: ${(e as Error).message}` }, { status: 502 });
  }
}
