import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { newId, publicState, readStore, writeStore } from '@/lib/vz/store';
import type { KidProfile } from '@/lib/vz/types';

export const runtime = 'nodejs';

const list = z.array(z.string().trim().min(1).max(60)).max(30);
const kid = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(40),
  age: z.number().int().min(3).max(19),
  grade: z.string().trim().min(1).max(40),
  board: z.string().trim().max(60).default(''),
  language: z.enum(['english', 'tanglish', 'tamil']).default('english'),
  subjects: list.default([]),
  strong: list.default([]),
  needsHelp: list.default([]),
  interests: z.string().trim().max(300).default(''),
  persona: z.enum(['akka-anna', 'strict-teacher', 'storyteller', 'science-explorer']),
  tutorGender: z.enum(['akka', 'anna']).optional(),
  voiceFemale: z.string().trim().max(40).optional(),
  voiceMale: z.string().trim().max(40).optional(),
  avatar: z.string().max(16).default('🧒'),
});

/** POST /api/vz/kids — add a child, or update one (with id). The saved child becomes active. */
export async function POST(req: NextRequest) {
  const parsed = kid.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile' }, { status: 400 });
  const store = readStore();
  const existing = parsed.data.id ? store.kids.find((k) => k.id === parsed.data.id) : undefined;
  const saved: KidProfile = {
    ...parsed.data,
    id: existing?.id ?? newId(),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  store.kids = existing ? store.kids.map((k) => (k.id === saved.id ? saved : k)) : [...store.kids, saved];
  store.activeKidId = saved.id;
  writeStore(store);
  return NextResponse.json(publicState(store));
}

/** PUT /api/vz/kids { activeKidId } — switch which child is learning now. */
export async function PUT(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { activeKidId?: string } | null;
  const store = readStore();
  if (!b?.activeKidId || !store.kids.some((k) => k.id === b.activeKidId))
    return NextResponse.json({ error: 'Unknown child' }, { status: 400 });
  store.activeKidId = b.activeKidId;
  writeStore(store);
  return NextResponse.json(publicState(store));
}

/** DELETE /api/vz/kids?id= — remove a child's profile (their classes stay in the library). */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  const store = readStore();
  store.kids = store.kids.filter((k) => k.id !== id);
  if (store.activeKidId === id) store.activeKidId = store.kids[0]?.id;
  writeStore(store);
  return NextResponse.json(publicState(store));
}
