import { NextResponse } from 'next/server';
import { helperToken, helperUrl } from '@/lib/vz/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/vz/helper — asks the subscription helper on this computer which CLIs are
 * installed and signed in. The browser can't reach the helper itself from Docker.
 */
export async function GET() {
  try {
    const r = await fetch(`${helperUrl()}/health`, { cache: 'no-store', signal: AbortSignal.timeout(25000) });
    const data = await r.json();
    return NextResponse.json({ reachable: true, ...data });
  } catch (e) {
    return NextResponse.json({ reachable: false, error: (e as Error).message });
  }
}

/**
 * POST /api/vz/helper {cli: 'claude' | 'codex'} — asks the helper to start that CLI's own
 * sign-in on this computer. The login page opens in this computer's browser; no password
 * or token passes through the classroom.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { cli?: string };
  const cli = body.cli === 'codex' ? 'codex' : 'claude';
  try {
    const r = await fetch(`${helperUrl()}/login/${cli}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${helperToken()}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(25000),
    });
    const data = await r.json().catch(() => ({}));
    return NextResponse.json(data, { status: r.status });
  } catch (e) {
    return NextResponse.json({ error: { message: (e as Error).message } }, { status: 502 });
  }
}
