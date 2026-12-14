import { NextResponse } from 'next/server';
import { publicState } from '@/lib/vz/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/vz/state — is the AI connected, and which kids are set up (no secrets). */
export function GET() {
  return NextResponse.json(publicState());
}
