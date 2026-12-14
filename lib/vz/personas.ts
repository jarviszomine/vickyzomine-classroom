/**
 * Vickyzomine Classroom: the AI tutor personas a parent can pick during onboarding.
 * Shared by the client (cards) and the server (prompt context).
 */
export type PersonaId = 'akka-anna' | 'strict-teacher' | 'storyteller' | 'science-explorer';

export interface Persona {
  id: PersonaId;
  name: string;
  /** Name the main teacher agent uses in class. {gender} picks Akka/Anna. */
  teacherName: string;
  emoji: string;
  tagline: string;
  description: string;
  /** Tailwind gradient classes for the card. */
  gradient: string;
  /** Instructions given to the AI about how this tutor teaches. */
  style: string;
}

export const PERSONAS: Persona[] = [
  {
    id: 'akka-anna',
    name: 'Friendly Akka / Anna',
    teacherName: 'Akka',
    emoji: '🤗',
    tagline: 'Warm, patient, always cheering',
    description:
      'Like a kind older sister or brother. Lots of encouragement, simple words, and a little Tanglish to keep it fun.',
    gradient: 'from-pink-500 to-orange-400',
    style:
      'Teach like a warm, patient older sibling (Akka or Anna). Encourage often, celebrate small wins, never make the child feel bad for a wrong answer. Use very simple words, short sentences and a few friendly Tanglish phrases (for example "Super!", "Seri, next paapom"). Check understanding with gentle questions.',
  },
  {
    id: 'strict-teacher',
    name: 'Strict Teacher',
    teacherName: 'Teacher',
    emoji: '📏',
    tagline: 'Structured, exam-ready, lots of practice',
    description:
      'A classic school teacher. Clear structure, definitions, worked examples and plenty of practice questions, exam style.',
    gradient: 'from-slate-600 to-indigo-600',
    style:
      'Teach like a disciplined, structured school teacher focused on exams. Start with clear definitions and rules, show step-by-step worked examples, then give graded practice questions from easy to hard in board-exam style. Point out common mistakes. Be polite but firm and precise.',
  },
  {
    id: 'storyteller',
    name: 'Fun Storyteller',
    teacherName: 'Kathai Thaatha',
    emoji: '📖',
    tagline: 'Stories, games and everyday examples',
    description:
      'Teaches through stories, games and everyday Tamil Nadu examples: dosa, cricket, kadai, festivals and trains.',
    gradient: 'from-amber-500 to-emerald-500',
    style:
      'Teach through a short story with recurring characters, little games and riddles. Use everyday Tamil Nadu examples (dosa, idli, cricket, the local kadai, Pongal, Chennai trains, temple festivals). Keep it playful but make sure every story clearly teaches the concept, and end with a quick recap.',
  },
  {
    id: 'science-explorer',
    name: 'Science Explorer',
    teacherName: 'Dr. Explorer',
    emoji: '🔬',
    tagline: 'Curious, hands-on, asks "why?"',
    description:
      'A curious experimenter. Asks "why?", suggests safe mini experiments at home and links every idea to the real world.',
    gradient: 'from-cyan-500 to-violet-600',
    style:
      'Teach like a curious scientist. Start from a surprising question or observation, let the child predict, then explain why. Suggest safe, simple experiments or activities the child can do at home with an adult, and connect each idea to real life and nature. Encourage the child to ask "why?".',
  },
];

export function getPersona(id: string | undefined | null): Persona {
  return PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
}

export type TutorGender = 'female' | 'male';

/** The one teacher a class gets for a tutor persona: name, voice gender, face and colour. */
export function teacherFor(
  personaId: string | undefined | null,
  tutorGender?: 'akka' | 'anna',
): { id: string; name: string; gender: TutorGender; avatar: string; color: string } {
  const p = getPersona(personaId);
  switch (p.id) {
    case 'akka-anna':
      return tutorGender === 'anna'
        ? { id: 'vz-teacher-anna', name: 'Anna', gender: 'male', avatar: '/avatars/instructor.png', color: '#f97316' }
        : { id: 'vz-teacher-akka', name: 'Akka', gender: 'female', avatar: '/avatars/assist-2.png', color: '#ec4899' };
    case 'strict-teacher':
      return { id: 'vz-teacher-strict', name: p.teacherName, gender: 'female', avatar: '/avatars/assist.png', color: '#4f46e5' };
    case 'storyteller':
      return { id: 'vz-teacher-story', name: p.teacherName, gender: 'male', avatar: '/avatars/teacher.png', color: '#10b981' };
    case 'science-explorer':
    default:
      return { id: 'vz-teacher-science', name: p.teacherName, gender: 'female', avatar: '/avatars/teacher-2.png', color: '#06b6d4' };
  }
}
