/**
 * Vickyzomine Classroom: browser voices worth teaching with.
 *
 * Browsers list every installed voice, and macOS ships novelty voices ("Whisper",
 * "Bad News", "Zarvox", "Bubbles"…) plus robotic ones. Picking a voice by position
 * in that list made teachers whisper or sing. This module drops those, ranks the
 * natural ones (Indian English first) and knows their gender.
 */

/** Novelty / effect voices (macOS) and old robotic ones: never used for teaching. */
const NOVELTY = new Set(
  [
    'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'good news', 'jester', 'organ',
    'superstar', 'trinoids', 'whisper', 'wobble', 'zarvox', 'deranged', 'hysterical', 'pipe organ',
    'fred', 'junior', 'kathy', 'ralph', 'princess', 'agnes', 'bruce', 'vicki', 'victoria',
  ],
);
/** Apple's "Eloquence" voices (Eddy, Flo, Grandma, …): robotic, skip unless nothing else. */
const ROBOTIC = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;

/** Known natural voices: gender and a quality score (higher is better). */
const KNOWN: Record<string, { gender: 'male' | 'female'; score: number }> = {
  // Indian English
  'microsoft neerja online (natural)': { gender: 'female', score: 100 },
  'microsoft prabhat online (natural)': { gender: 'male', score: 99 },
  veena: { gender: 'female', score: 95 },
  isha: { gender: 'female', score: 95 },
  rishi: { gender: 'male', score: 94 },
  'microsoft heera': { gender: 'female', score: 90 },
  'microsoft ravi': { gender: 'male', score: 89 },
  // Other English
  'google uk english female': { gender: 'female', score: 85 },
  'google uk english male': { gender: 'male', score: 84 },
  'google us english': { gender: 'female', score: 83 },
  'microsoft aria online (natural)': { gender: 'female', score: 88 },
  'microsoft jenny online (natural)': { gender: 'female', score: 87 },
  'microsoft guy online (natural)': { gender: 'male', score: 86 },
  samantha: { gender: 'female', score: 80 },
  ava: { gender: 'female', score: 82 },
  allison: { gender: 'female', score: 79 },
  susan: { gender: 'female', score: 76 },
  karen: { gender: 'female', score: 78 },
  moira: { gender: 'female', score: 75 },
  tessa: { gender: 'female', score: 74 },
  daniel: { gender: 'male', score: 79 },
  alex: { gender: 'male', score: 78 },
  tom: { gender: 'male', score: 76 },
  aaron: { gender: 'male', score: 75 },
  arthur: { gender: 'male', score: 75 },
  'microsoft zira': { gender: 'female', score: 60 },
  'microsoft david': { gender: 'male', score: 59 },
  'microsoft mark': { gender: 'male', score: 58 },
};

interface VoiceLike {
  name: string;
  lang?: string;
  voiceURI?: string;
}

/** The voice's base name: "Samantha (Enhanced)" → "samantha", "Microsoft Ravi - English (India)" → "microsoft ravi". */
function baseName(name: string | undefined): string {
  return (name ?? '')
    .toLowerCase()
    .replace(/\s*\((enhanced|premium|english.*|.*united.*)\)\s*$/i, '')
    .replace(/\s+-\s+.*$/, '')
    .trim();
}

export function isNoveltyVoice(name: string | undefined): boolean {
  return NOVELTY.has(baseName(name));
}

export function voiceGender(name: string | undefined): 'male' | 'female' | undefined {
  return KNOWN[baseName(name)]?.gender;
}

function score(v: VoiceLike, lang: string): number {
  const name = v.name;
  if (isNoveltyVoice(name)) return -1000;
  let s = KNOWN[baseName(name)]?.score ?? 40;
  if (/\((enhanced|premium)\)/i.test(name) || /natural/i.test(name)) s += 8;
  if (ROBOTIC.test(name)) s -= 60;
  const vl = (v.lang || '').toLowerCase();
  const want = lang.toLowerCase();
  if (vl === want) s += 20;
  else if (vl.split('-')[0] === want.split('-')[0]) s += 10;
  else s -= 200; // other language: only as a last resort
  if (vl === 'en-in') s += 15; // Indian English sounds most natural to our learners
  return s;
}

/** Good voices for a language, best first. Novelty voices are always removed. */
export function rankVoices<T extends VoiceLike>(voices: readonly T[], lang = 'en-IN'): T[] {
  return voices
    .filter((v) => !isNoveltyVoice(v.name))
    .map((v) => ({ v, s: score(v, lang) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.v);
}

/** The best voice for a language and, when known, a gender. */
export function bestVoice<T extends VoiceLike>(
  voices: readonly T[],
  lang = 'en-IN',
  gender?: 'male' | 'female',
): T | null {
  const ranked = rankVoices(voices, lang);
  if (gender) {
    const g = ranked.find((v) => voiceGender(v.name) === gender && score(v, lang) > 0);
    if (g) return g;
  }
  return ranked[0] ?? null;
}

/** The class teacher's gender, saved by the home page (browser only). */
export function preferredTeacherGender(): 'male' | 'female' | undefined {
  try {
    const g = typeof localStorage !== 'undefined' ? localStorage.getItem('vz.teacherGender') : null;
    return g === 'male' || g === 'female' ? g : undefined;
  } catch {
    return undefined;
  }
}
