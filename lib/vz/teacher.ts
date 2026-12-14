import 'server-only';

// Vickyzomine Classroom: every class is taught by ONE teacher, the tutor the parent
// picked for the active child (no AI-invented classmates or roles).
import type { GeneratedAgentConfig } from '@/lib/types/stage';
import { getBuiltInAgent } from '@/lib/orchestration/registry/built-in';
import { getPersona, teacherFor } from './personas';
import { activeKid } from './store';
import { VOICE_MODEL_ID, VOICE_PROVIDER_ID, voiceFor } from './voices';

export function vzTeacherAgent(): GeneratedAgentConfig | null {
  const kid = activeKid();
  if (!kid) return null;
  const persona = getPersona(kid.persona);
  const t = teacherFor(kid.persona, kid.tutorGender);
  const base = getBuiltInAgent('default-1')?.persona ?? '';
  return {
    id: t.id,
    name: t.name,
    role: 'teacher',
    persona: `You are ${t.name}, ${kid.name}'s personal tutor and the only teacher in this class. There are no other students: speak directly to ${kid.name}.\n\n${persona.style}\n\n${base}`,
    avatar: t.avatar,
    color: t.color,
    priority: 10,
    // Natural voice from the local voice service, when it is set up.
    ...(process.env.VZ_VOICE_URL
      ? { voiceConfig: { providerId: VOICE_PROVIDER_ID, modelId: VOICE_MODEL_ID, voiceId: voiceFor(t.gender, kid) } }
      : {}),
    voiceDesign: {
      identity: `${t.gender} teacher`,
      gender: t.gender,
      texture: t.gender === 'female' ? 'clear, warm voice' : 'clear, friendly voice',
      delivery: 'calm, encouraging, moderate pace',
    },
  };
}
