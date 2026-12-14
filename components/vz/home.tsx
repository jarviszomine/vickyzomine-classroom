'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Cpu, Pencil, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getState, saveKid, switchKid } from '@/lib/vz/client';
import { getPersona, teacherFor, type PersonaId } from '@/lib/vz/personas';
import type { KidProfile, VzPublicState } from '@/lib/vz/types';

/**
 * Loads Vickyzomine state on the home page and sends first-time visitors through
 * Setup (connect an AI) and Onboarding (add a child).
 */
export function useVzHome() {
  const router = useRouter();
  const [state, setState] = useState<VzPublicState | null>(null);

  useEffect(() => {
    let alive = true;
    getState()
      .then((s) => {
        if (!alive) return;
        if (!s.configured) router.replace('/setup');
        else if (s.kids.length === 0) router.replace('/onboarding');
        setState(s);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [router]);

  const kid = state?.kids.find((k) => k.id === state.activeKidId) ?? state?.kids[0];
  const select = useCallback(async (id: string) => setState(await switchKid(id)), []);
  /** Pick the class teacher: saved as the child's tutor, so every request uses it. */
  const pickTeacher = useCallback(
    async (persona: PersonaId, tutorGender?: 'akka' | 'anna') => {
      if (!kid) return;
      setState(await saveKid({ ...kid, persona, ...(tutorGender ? { tutorGender } : {}) }));
    },
    [kid],
  );
  useEffect(() => {
    // The browser voice for the teacher follows the tutor's gender.
    if (!kid) return;
    try {
      localStorage.setItem('vz.teacherGender', teacherFor(kid.persona, kid.tutorGender).gender);
    } catch {
      /* ignore */
    }
  }, [kid]);
  return { state, kid, select, pickTeacher };
}

export function teacherNameFor(kid: KidProfile): string {
  const p = getPersona(kid.persona);
  return p.id === 'akka-anna' ? (kid.tutorGender === 'anna' ? 'Anna' : 'Akka') : p.teacherName;
}

/** Replaces OpenMAIC's "Hi, Learner" bar: the active child, their tutor, and a switcher. */
export function KidBar({
  state,
  kid,
  onSelect,
  compact = false,
}: {
  state: VzPublicState | null;
  kid: KidProfile | undefined;
  onSelect: (id: string) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!kid)
    return <div className={cn('h-[52px]', compact ? 'w-24' : 'w-48')} aria-hidden />;
  const persona = getPersona(kid.persona);

  return (
    <div ref={ref} className={cn('relative', compact ? 'pl-1 pt-1' : 'pl-3 pt-3')}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-left transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
        data-testid="vz-kid-bar"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/15 text-xl">{kid.avatar}</span>
        <span className="leading-tight">
          <span className="block text-[13px] font-semibold">Vanakkam, {kid.name}!</span>
          {!compact && (
            <span className="block text-[11px] text-muted-foreground">
              {persona.emoji} {teacherNameFor(kid)} · {kid.grade}
            </span>
          )}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute left-2 top-full z-50 mt-1 w-72 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-xl">
          <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Who is learning?</div>
          {state?.kids.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => {
                onSelect(k.id);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-accent"
            >
              <span className="text-lg">{k.avatar}</span>
              <span className="flex-1">
                {k.name} <span className="text-xs text-muted-foreground">· {k.grade}</span>
              </span>
              {k.id === kid.id && <Check className="h-4 w-4 text-violet-500" />}
            </button>
          ))}
          <div className="my-1 h-px bg-border" />
          <MenuItem icon={<Pencil className="h-4 w-4" />} onClick={() => router.push(`/onboarding?edit=${kid.id}`)}>
            Edit {kid.name}&apos;s profile & tutor
          </MenuItem>
          <MenuItem icon={<UserPlus className="h-4 w-4" />} onClick={() => router.push('/onboarding')}>
            Add another child
          </MenuItem>
          <MenuItem icon={<Cpu className="h-4 w-4" />} onClick={() => router.push('/setup')}>
            AI setup ({state?.ai?.mode === 'api' ? state.ai.model : state?.ai?.mode === 'claude' ? 'Claude' : 'ChatGPT'})
          </MenuItem>
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, onClick, children }: { icon: React.ReactNode; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-accent">
      <span className="text-muted-foreground">{icon}</span>
      {children}
    </button>
  );
}

/** Lesson ideas from the child's profile: weak subjects first, then a challenge. */
export function lessonIdeas(kid: KidProfile): { label: string; prompt: string; tone: 'help' | 'strong' | 'fun' }[] {
  const ideas: { label: string; prompt: string; tone: 'help' | 'strong' | 'fun' }[] = [];
  const board = kid.board ? ` (${kid.board})` : '';
  for (const s of kid.needsHelp.slice(0, 3))
    ideas.push({
      tone: 'help',
      label: `Help with ${s}`,
      prompt: `Help ${kid.name} with ${s}. Pick one important ${kid.grade}${board} ${s} topic that students usually find hard. Start with a fun game, then teach it slowly through hands-on activities, games and picture slides, checking understanding along the way, and end with a quiz game. About 15 minutes.`,
    });
  for (const s of kid.strong.slice(0, 2))
    ideas.push({
      tone: 'strong',
      label: `${s} challenge`,
      prompt: `${kid.name} is strong in ${s}. Make a fun ${kid.grade} ${s} challenge class: a slightly harder topic just beyond the syllabus, taught through puzzles, games and hands-on activities, ending with a quiz game. About 15 minutes.`,
    });
  const interest = kid.interests.split(',').map((x) => x.trim()).filter(Boolean)[0];
  if (interest)
    ideas.push({
      tone: 'fun',
      label: `Learn with ${interest}`,
      prompt: `Teach ${kid.name} a useful ${kid.grade} topic through ${interest}: pick a ${kid.subjects[0] ?? 'Maths'} concept that connects naturally, start with a game, keep it playful with activities and pictures, and end with a short quiz game.`,
    });
  return ideas.slice(0, 5);
}

export function LessonIdeas({ kid, onPick }: { kid: KidProfile | undefined; onPick: (prompt: string) => void }) {
  if (!kid) return null;
  const ideas = lessonIdeas(kid);
  if (!ideas.length) return null;
  return (
    <div className="mt-4 w-full" data-testid="vz-lesson-ideas">
      <div className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
        Suggested for {kid.name}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {ideas.map((i) => (
          <button
            key={i.label}
            type="button"
            onClick={() => onPick(i.prompt)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              i.tone === 'help' && 'border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300',
              i.tone === 'strong' && 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300',
              i.tone === 'fun' && 'border-violet-500/30 bg-violet-500/10 text-violet-700 hover:bg-violet-500/20 dark:text-violet-300',
            )}
          >
            {i.tone === 'help' ? '🆘 ' : i.tone === 'strong' ? '💪 ' : '🎈 '}
            {i.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const TEACHER_CHOICES: { persona: PersonaId; gender?: 'akka' | 'anna'; label: string; emoji: string; note: string }[] = [
  { persona: 'akka-anna', gender: 'akka', label: 'Akka', emoji: '🤗', note: 'Warm, patient, always cheering' },
  { persona: 'akka-anna', gender: 'anna', label: 'Anna', emoji: '😊', note: 'Warm, patient, always cheering' },
  { persona: 'strict-teacher', label: 'Strict Teacher', emoji: '📏', note: 'Structured, exam-ready practice' },
  { persona: 'storyteller', label: 'Kathai Thaatha', emoji: '📖', note: 'Stories, games, everyday examples' },
  { persona: 'science-explorer', label: 'Dr. Explorer', emoji: '🔬', note: 'Curious, hands-on, asks "why?"' },
];

/**
 * Replaces OpenMAIC's agent bar (teacher + AI classmates): the class has one teacher,
 * and this picks which one. The choice becomes the child's tutor.
 */
export function TeacherPicker({
  kid,
  onPick,
}: {
  kid: KidProfile | undefined;
  onPick: (persona: PersonaId, gender?: 'akka' | 'anna') => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  if (!kid) return null;
  const current = teacherFor(kid.persona, kid.tutorGender);
  const isCurrent = (c: (typeof TEACHER_CHOICES)[number]) =>
    c.persona === kid.persona && (c.persona !== 'akka-anna' || (c.gender ?? 'akka') === (kid.tutorGender ?? 'akka'));
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 py-1 pl-1 pr-3 text-sm shadow-sm hover:border-violet-400 dark:border-white/10 dark:bg-white/5"
        aria-haspopup="listbox"
        aria-expanded={open}
        data-testid="vz-teacher-picker"
      >
        <img src={current.avatar} alt="" className="h-7 w-7 rounded-full object-cover" />
        <span className="text-left leading-tight">
          <span className="block text-[10px] uppercase tracking-wider text-slate-500">Teacher</span>
          <span className="block font-medium">{current.name}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/10 dark:bg-slate-900"
        >
          <div className="px-3 pb-1 pt-2 text-xs text-slate-500">Who should teach {kid.name}&apos;s class?</div>
          {TEACHER_CHOICES.map((c) => {
            const t = teacherFor(c.persona, c.gender);
            return (
              <button
                key={c.label}
                type="button"
                role="option"
                aria-selected={isCurrent(c)}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onPick(c.persona, c.gender);
                    setOpen(false);
                  } finally {
                    setBusy(false);
                  }
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-violet-50 dark:hover:bg-white/5',
                  isCurrent(c) && 'bg-violet-50 dark:bg-white/10',
                )}
              >
                <img src={t.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {c.emoji} {c.label}
                  </span>
                  <span className="block text-xs text-slate-500">{c.note}</span>
                </span>
                {isCurrent(c) && <Check className="h-4 w-4 text-violet-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
