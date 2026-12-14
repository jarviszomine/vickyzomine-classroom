/**
 * Vickyzomine Classroom: natural teacher voices (Kokoro, open-source, runs on this
 * computer in the "voice" container). Two female and two male choices; the female
 * pick speaks for Akka, Strict Teacher and Dr. Explorer, the male pick for Anna and
 * Kathai Thaatha.
 */
export interface VoiceOption {
  id: string;
  name: string;
  note: string;
}

export const VOICE_OPTIONS: Record<'female' | 'male', VoiceOption[]> = {
  female: [
    { id: 'hf_alpha', name: 'Meena', note: 'Indian accent, warm' },
    { id: 'af_heart', name: 'Heart', note: 'American accent, gentle' },
  ],
  male: [
    { id: 'hm_psi', name: 'Arjun', note: 'Indian accent, friendly' },
    { id: 'am_michael', name: 'Michael', note: 'American accent, calm' },
  ],
};

/** The runtime TTS provider id for the voice container (the preset id of the "kokoro" entry in openmaic.yml). */
export const VOICE_PROVIDER_ID = 'lemonade-tts';
export const VOICE_MODEL_ID = 'kokoro-v1';

export const PREVIEW_TEXT =
  'Vanakkam! I am your teacher. Today we will learn something fun together. Ready? Super, let us start!';

export function voiceFor(gender: 'female' | 'male', kid?: { voiceFemale?: string; voiceMale?: string }): string {
  const picked = gender === 'female' ? kid?.voiceFemale : kid?.voiceMale;
  return VOICE_OPTIONS[gender].some((v) => v.id === picked) ? picked! : VOICE_OPTIONS[gender][0].id;
}
