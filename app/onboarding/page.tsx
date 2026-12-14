'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { StepDots, VzBackdrop, Wordmark } from '@/components/vz/brand';
import { deleteKid, getState, saveKid } from '@/lib/vz/client';
import { VOICE_OPTIONS, type VoiceOption } from '@/lib/vz/voices';
import { PERSONAS, type PersonaId } from '@/lib/vz/personas';
import type { KidProfile } from '@/lib/vz/types';

const AVATARS = ['🧒', '👧', '👦', '🧑‍🎓', '🦁', '🐯', '🐼', '🦄', '🚀', '⚽', '🎨', '🦖'];
const GRADES = ['LKG', 'UKG', ...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`)];
const BOARDS = ['Samacheer (TN State Board)', 'CBSE', 'ICSE', 'IGCSE / IB', 'Other state board', 'Homeschool'];
const LANGS: { id: KidProfile['language']; label: string; sample: string }[] = [
  { id: 'english', label: 'English', sample: '"Let\'s learn fractions!"' },
  { id: 'tanglish', label: 'Tanglish', sample: '"Super-aa pannita! Next paapom"' },
  { id: 'tamil', label: 'தமிழ்', sample: '"பின்னங்களை கற்போம்!"' },
];
const INTEREST_IDEAS = ['Cricket', 'Drawing', 'Dinosaurs', 'Space', 'Music', 'Cooking', 'Video games', 'Animals', 'Cars', 'Dance', 'Stories', 'Robots'];

function subjectsFor(grade: string): string[] {
  const n = grade.startsWith('Class ') ? Number(grade.slice(6)) : 0;
  if (n <= 2) return ['English', 'Tamil', 'Maths', 'EVS', 'Rhymes & Stories', 'Drawing'];
  if (n <= 5) return ['English', 'Tamil', 'Maths', 'Science', 'Social Science', 'Hindi', 'Computer'];
  if (n <= 10) return ['English', 'Tamil', 'Maths', 'Science', 'Social Science', 'Hindi', 'Computer Science'];
  return ['English', 'Tamil', 'Maths', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Accountancy', 'Commerce', 'Economics'];
}

type Level = 'strong' | 'ok' | 'help';

function Chip({ active, onClick, children, className }: { active?: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1.5 text-sm transition-colors',
        active
          ? 'border-violet-500 bg-violet-500/10 text-violet-700 dark:text-violet-300'
          : 'border-slate-200 bg-white/70 hover:border-violet-300 dark:border-white/10 dark:bg-white/[0.03]',
        className,
      )}
    >
      {children}
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get('edit');
  const [step, setStep] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [hasKids, setHasKids] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [age, setAge] = useState(10);
  const [grade, setGrade] = useState('Class 5');
  const [board, setBoard] = useState(BOARDS[0]);
  const [language, setLanguage] = useState<KidProfile['language']>('english');
  const [subjects, setSubjects] = useState<string[]>(['English', 'Maths', 'Science']);
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [customSubject, setCustomSubject] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [interestText, setInterestText] = useState('');
  const [persona, setPersona] = useState<PersonaId>('akka-anna');
  const [tutorGender, setTutorGender] = useState<'akka' | 'anna'>('akka');
  const [voiceFemale, setVoiceFemale] = useState(VOICE_OPTIONS.female[0].id);
  const [voiceMale, setVoiceMale] = useState(VOICE_OPTIONS.male[0].id);

  useEffect(() => {
    getState()
      .then((s) => {
        if (!s.configured) {
          router.replace('/setup');
          return;
        }
        setHasKids(s.kids.length > 0);
        const k = editId ? s.kids.find((x) => x.id === editId) : undefined;
        if (k) {
          setName(k.name);
          setAvatar(k.avatar);
          setAge(k.age);
          setGrade(k.grade);
          setBoard(k.board);
          setLanguage(k.language);
          setSubjects(k.subjects);
          setLevels(
            Object.fromEntries(k.subjects.map((sub) => [sub, k.strong.includes(sub) ? 'strong' : k.needsHelp.includes(sub) ? 'help' : 'ok'])),
          );
          const known = k.interests.split(',').map((x) => x.trim()).filter(Boolean);
          setInterests(known.filter((x) => INTEREST_IDEAS.includes(x)));
          setInterestText(known.filter((x) => !INTEREST_IDEAS.includes(x)).join(', '));
          setPersona(k.persona);
          setTutorGender(k.tutorGender ?? 'akka');
          if (k.voiceFemale) setVoiceFemale(k.voiceFemale);
          if (k.voiceMale) setVoiceMale(k.voiceMale);
        }
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, [editId, router]);

  const suggested = useMemo(() => Array.from(new Set([...subjectsFor(grade), ...subjects])), [grade, subjects]);
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const levelOf = (s: string): Level => levels[s] ?? 'ok';

  const steps = ['Connect AI', 'Your child', 'Start learning'];
  const pages = ['About', 'Subjects', 'Tutor', 'Ready'];

  const canNext =
    (step === 0 && name.trim().length > 0) || (step === 1 && subjects.length > 0) || step === 2 || step === 3;

  const kidData = (): Partial<KidProfile> => ({
    ...(editId ? { id: editId } : {}),
    name: name.trim(),
    avatar,
    age,
    grade,
    board,
    language,
    subjects,
    strong: subjects.filter((s) => levelOf(s) === 'strong'),
    needsHelp: subjects.filter((s) => levelOf(s) === 'help'),
    interests: [...interests, ...interestText.split(',').map((x) => x.trim()).filter(Boolean)].join(', '),
    persona,
    tutorGender,
    voiceFemale,
    voiceMale,
  });

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await saveKid(kidData());
      window.location.assign('/'); // full load so the home page sees the saved AI setup
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editId || !confirm(`Remove ${name}'s profile? Their saved classes stay in the library.`)) return;
    await deleteKid(editId);
    window.location.assign('/');
  };

  const chosen = PERSONAS.find((p) => p.id === persona) ?? PERSONAS[0];
  const teacherName = chosen.id === 'akka-anna' ? (tutorGender === 'anna' ? 'Anna' : 'Akka') : chosen.teacherName;

  if (!loaded)
    return (
      <VzBackdrop>
        <div className="flex min-h-[100dvh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
        </div>
      </VzBackdrop>
    );

  return (
    <VzBackdrop>
      <div className="mx-auto flex min-h-[100dvh] max-w-3xl flex-col px-4 py-8 md:py-12">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Wordmark size="sm" />
          <StepDots step={1} labels={steps} />
        </header>

        <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-violet-600 dark:text-violet-400">
          {editId ? 'Edit profile' : hasKids ? 'Add another child' : 'Tell us about your child'} · {step + 1} / {pages.length}
        </div>
        <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all" style={{ width: `${((step + 1) / pages.length) * 100}%` }} />
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white/90 p-5 shadow-sm md:p-7 dark:border-white/10 dark:bg-white/[0.04]">
          {step === 0 && (
            <div className="grid gap-6">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Who is learning? 🎒</h1>
              <Field label="Child's name" hint="The tutor will call them by this name.">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aadhya" maxLength={40} autoFocus className="text-base" />
              </Field>
              <Field label="Pick an avatar">
                <div className="flex flex-wrap gap-2">
                  {AVATARS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAvatar(a)}
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-xl border text-2xl',
                        avatar === a ? 'border-violet-500 ring-2 ring-violet-500/30' : 'border-slate-200 dark:border-white/10',
                      )}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </Field>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label={`Age: ${age}`}>
                  <input type="range" min={3} max={18} value={age} onChange={(e) => setAge(Number(e.target.value))} className="accent-violet-600" />
                </Field>
                <Field label="Class">
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-white/10 dark:bg-slate-900"
                  >
                    {GRADES.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="School board / syllabus">
                <div className="flex flex-wrap gap-2">
                  {BOARDS.map((b) => (
                    <Chip key={b} active={board === b} onClick={() => setBoard(b)}>
                      {b}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label="How should the tutor talk?">
                <div className="grid gap-2 sm:grid-cols-3">
                  {LANGS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setLanguage(l.id)}
                      className={cn(
                        'rounded-xl border p-3 text-left',
                        language === l.id ? 'border-violet-500 ring-2 ring-violet-500/20' : 'border-slate-200 dark:border-white/10',
                      )}
                    >
                      <div className="font-semibold">{l.label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{l.sample}</div>
                    </button>
                  ))}
                </div>
              </Field>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-6">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">What does {name || 'your child'} study? 📚</h1>
              <Field label="Subjects at school" hint="Tap to select. Add your own if it's missing.">
                <div className="flex flex-wrap gap-2">
                  {suggested.map((s) => (
                    <Chip key={s} active={subjects.includes(s)} onClick={() => setSubjects(toggle(subjects, s))}>
                      {s}
                    </Chip>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder="Another subject (e.g. Sanskrit, Abacus)"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && customSubject.trim()) {
                        setSubjects(Array.from(new Set([...subjects, customSubject.trim()])));
                        setCustomSubject('');
                      }
                    }}
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (customSubject.trim()) setSubjects(Array.from(new Set([...subjects, customSubject.trim()])));
                      setCustomSubject('');
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </Field>
              {subjects.length > 0 && (
                <Field label="How is it going in each subject?" hint="The tutor goes slower and checks more often where help is needed, and adds challenges where they're strong.">
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-white/5 dark:border-white/10">
                    {subjects.map((s) => (
                      <div key={s} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <span className="text-sm font-medium">{s}</span>
                        <div className="flex gap-1">
                          {(
                            [
                              ['help', 'Needs help 🆘'],
                              ['ok', 'Okay 🙂'],
                              ['strong', 'Strong 💪'],
                            ] as [Level, string][]
                          ).map(([lv, label]) => (
                            <button
                              key={lv}
                              type="button"
                              onClick={() => setLevels({ ...levels, [s]: lv })}
                              className={cn(
                                'rounded-full px-2.5 py-1 text-xs',
                                levelOf(s) === lv
                                  ? lv === 'help'
                                    ? 'bg-amber-500 text-white'
                                    : lv === 'strong'
                                      ? 'bg-emerald-500 text-white'
                                      : 'bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900'
                                  : 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300',
                              )}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Field>
              )}
              <Field label={`What does ${name || "your child"} love?`} hint="Used in examples, so lessons feel like their world.">
                <div className="flex flex-wrap gap-2">
                  {INTEREST_IDEAS.map((i) => (
                    <Chip key={i} active={interests.includes(i)} onClick={() => setInterests(toggle(interests, i))}>
                      {i}
                    </Chip>
                  ))}
                </div>
                <Input value={interestText} onChange={(e) => setInterestText(e.target.value)} placeholder="Anything else? (e.g. Chhota Bheem, trains, Lego)" />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-6">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Choose {name || 'your child'}&apos;s AI tutor ✨</h1>
              <div className="grid gap-3 sm:grid-cols-2">
                {PERSONAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPersona(p.id)}
                    className={cn(
                      'group overflow-hidden rounded-2xl border text-left transition-all',
                      persona === p.id ? 'border-violet-500 ring-2 ring-violet-500/30' : 'border-slate-200 hover:border-violet-300 dark:border-white/10',
                    )}
                  >
                    <div className={cn('flex items-center gap-3 bg-gradient-to-r p-4 text-white', p.gradient)}>
                      <span className="text-3xl">{p.emoji}</span>
                      <div>
                        <div className="font-semibold">{p.name}</div>
                        <div className="text-xs text-white/85">{p.tagline}</div>
                      </div>
                    </div>
                    <div className="p-4 text-sm text-slate-600 dark:text-slate-300">{p.description}</div>
                  </button>
                ))}
              </div>
              {persona === 'akka-anna' && (
                <Field label="Akka or Anna?">
                  <div className="flex gap-2">
                    <Chip active={tutorGender === 'akka'} onClick={() => setTutorGender('akka')}>
                      👩 Akka
                    </Chip>
                    <Chip active={tutorGender === 'anna'} onClick={() => setTutorGender('anna')}>
                      👨 Anna
                    </Chip>
                  </div>
                </Field>
              )}
              <Field label="Teacher's voice: tap ▶ to listen">
                <div className="grid gap-4 sm:grid-cols-2">
                  <VoiceChoice
                    title="Female teachers (Akka, Strict Teacher, Dr. Explorer)"
                    options={VOICE_OPTIONS.female}
                    value={voiceFemale}
                    onChange={setVoiceFemale}
                  />
                  <VoiceChoice
                    title="Male teachers (Anna, Kathai Thaatha)"
                    options={VOICE_OPTIONS.male}
                    value={voiceMale}
                    onChange={setVoiceMale}
                  />
                </div>
              </Field>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6">
              <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">All set for {name}! 🎉</h1>
              <div className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 dark:border-white/10">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500/10 text-4xl">{avatar}</div>
                <div className="text-sm">
                  <div className="text-lg font-semibold">{name}</div>
                  <div className="text-slate-600 dark:text-slate-400">
                    Age {age} · {grade} · {board}
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">Talks in {LANGS.find((l) => l.id === language)?.label}</div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-500/20 dark:bg-emerald-500/10">
                  <div className="font-semibold">💪 Strong at</div>
                  <div className="text-slate-600 dark:text-slate-300">{subjects.filter((s) => levelOf(s) === 'strong').join(', ') || '—'}</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-500/20 dark:bg-amber-500/10">
                  <div className="font-semibold">🆘 Needs help with</div>
                  <div className="text-slate-600 dark:text-slate-300">{subjects.filter((s) => levelOf(s) === 'help').join(', ') || '—'}</div>
                </div>
              </div>
              <div className={cn('flex items-center gap-3 rounded-2xl bg-gradient-to-r p-4 text-white', chosen.gradient)}>
                <span className="text-3xl">{chosen.emoji}</span>
                <div className="text-sm">
                  <div className="font-semibold">Tutor: {teacherName}</div>
                  <div className="text-white/85">{chosen.tagline}</div>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Every class, quiz and chat will be made for {name}: their class level, syllabus, the subjects they need help with, and{' '}
                {teacherName}&apos;s teaching style. You can edit this any time.
              </p>
            </div>
          )}

          {error && <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}

          <div className="mt-8 flex items-center justify-between gap-3">
            <div className="flex gap-2">
              {step > 0 ? (
                <Button variant="ghost" onClick={() => setStep(step - 1)}>
                  <ArrowLeft className="mr-1 h-4 w-4" /> Back
                </Button>
              ) : hasKids ? (
                <Button variant="ghost" onClick={() => router.push('/')}>
                  Cancel
                </Button>
              ) : (
                <span />
              )}
              {editId && (
                <Button variant="ghost" className="text-red-600" onClick={remove}>
                  <Trash2 className="mr-1 h-4 w-4" /> Remove
                </Button>
              )}
            </div>
            {step < pages.length - 1 ? (
              <Button disabled={!canNext} onClick={() => setStep(step + 1)} className="bg-violet-600 text-white hover:bg-violet-500">
                Next <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button disabled={busy} onClick={submit} className="bg-violet-600 text-white hover:bg-violet-500">
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                {editId ? 'Save changes' : 'Start learning'}
              </Button>
            )}
          </div>
        </section>
      </div>
    </VzBackdrop>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense>
      <Onboarding />
    </Suspense>
  );
}

/** Two voices to pick from, each with a ▶ sample from the local voice service. */
function VoiceChoice({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: VoiceOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null);
  const play = async (id: string) => {
    setError('');
    audio.current?.pause();
    setPlaying(id);
    try {
      const r = await fetch('/api/vz/voice-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice: id }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error || `HTTP ${r.status}`);
      const url = URL.createObjectURL(await r.blob());
      const a = new Audio(url);
      audio.current = a;
      a.onended = () => setPlaying(null);
      await a.play();
    } catch (e) {
      setPlaying(null);
      setError((e as Error).message);
    }
  };
  return (
    <div className="rounded-2xl border border-slate-200 p-3 dark:border-white/10">
      <div className="mb-2 text-xs text-slate-500">{title}</div>
      <div className="grid gap-2">
        {options.map((v) => (
          <div
            key={v.id}
            className={cn(
              'flex items-center gap-3 rounded-xl border p-2',
              value === v.id ? 'border-violet-500 ring-2 ring-violet-500/20' : 'border-slate-200 dark:border-white/10',
            )}
          >
            <button
              type="button"
              aria-label={`Play ${v.name}`}
              onClick={() => void play(v.id)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white hover:bg-violet-500"
            >
              {playing === v.id ? <Loader2 className="h-4 w-4 animate-spin" /> : '▶'}
            </button>
            <button type="button" onClick={() => onChange(v.id)} className="min-w-0 flex-1 text-left">
              <div className="text-sm font-medium">{v.name}</div>
              <div className="text-xs text-slate-500">{v.note}</div>
            </button>
            {value === v.id && <span className="text-xs font-medium text-violet-600">Selected</span>}
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-red-600">Could not play the sample: {error}</p>}
    </div>
  );
}
