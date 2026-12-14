import { describe, expect, it } from 'vitest';
import { bestVoice, isNoveltyVoice, rankVoices } from '@/lib/audio/good-voices';

const v = (name: string, lang: string) => ({ name, lang, voiceURI: name });
const MAC = [
  v('Albert', 'en-US'), v('Bad News', 'en-US'), v('Whisper', 'en-US'), v('Zarvox', 'en-US'),
  v('Eddy (English (United States))', 'en-US'), v('Samantha', 'en-US'), v('Daniel', 'en-GB'),
  v('Rishi', 'en-IN'), v('Karen', 'en-AU'), v('Lekha', 'hi-IN'),
];

describe('good voices', () => {
  it('never offers novelty voices', () => {
    expect(isNoveltyVoice('Whisper')).toBe(true);
    expect(rankVoices(MAC).map((x) => x.name)).not.toContain('Whisper');
    expect(rankVoices(MAC).map((x) => x.name)).not.toContain('Bad News');
  });
  it('puts Indian English first', () => {
    expect(rankVoices(MAC, 'en-IN')[0].name).toBe('Rishi');
  });
  it('matches the teacher gender', () => {
    expect(bestVoice(MAC, 'en-US', 'female')?.name).toBe('Samantha');
    expect(bestVoice(MAC, 'en-IN', 'male')?.name).toBe('Rishi');
  });
});
