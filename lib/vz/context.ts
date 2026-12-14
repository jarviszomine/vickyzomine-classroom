import { getPersona } from './personas';
import type { KidProfile } from './types';

const LANGUAGE: Record<KidProfile['language'], string> = {
  english:
    'Speak and write in simple English suited to the child\'s age. Use Indian examples, names and rupees.',
  tanglish:
    'Write slides in simple English. In spoken lines and chat, mix in friendly Tanglish (Tamil words written in English letters, e.g. "Super-aa pannita!", "Seri, next paapom") while keeping the main explanation in clear English.',
  tamil:
    'Explain in simple Tamil (தமிழ் script) where possible, with English technical terms in brackets the first time they appear. Keep sentences short.',
};

/** The learner + tutor context added in front of every AI request. */
export function kidContext(kid: KidProfile | undefined): string {
  if (!kid) return '';
  const p = getPersona(kid.persona);
  const teacher =
    p.id === 'akka-anna' ? (kid.tutorGender === 'anna' ? 'Anna' : 'Akka') : p.teacherName;
  const lines = [
    '## Vickyzomine Classroom: who you are teaching',
    `Learner: ${kid.name}, age ${kid.age}, ${kid.grade}${kid.board ? `, ${kid.board} syllabus` : ''}.`,
    kid.subjects.length ? `Subjects at school: ${kid.subjects.join(', ')}.` : '',
    kid.strong.length ? `Strong at: ${kid.strong.join(', ')} (can move faster, add a challenge).` : '',
    kid.needsHelp.length
      ? `Needs extra help with: ${kid.needsHelp.join(', ')} (go slower, more examples, check understanding often).`
      : '',
    kid.interests ? `Loves / interested in: ${kid.interests} (use these in examples).` : '',
    `Address the learner by name (${kid.name}) now and then.`,
    '',
    `## Tutor persona: ${p.name}`,
    `The main teacher in class is called "${teacher}". ${p.style}`,
    '',
    '## How a class should feel (for planning the outline and each scene)',
    'Children learn by doing and seeing. A class is a fun journey, not a slide show:',
    '- The FIRST scene is a hook the child can play with: a small game, puzzle or hands-on interactive activity (an `interactive` scene, widgetType "game" or "simulation"), or a picture story that sets up a question. Never open with a plain text slide.',
    '- Alternate: activity / game → short picture-rich slide (one idea, big visual, few words) → activity / game → … Never two plain slides in a row.',
    '- Use several interactive scenes (games, drag-and-drop, sorting, matching, simulations, visual counters) — as many as the topic allows, more than the usual limit.',
    '- Slides should look illustrated: diagrams, emojis, simple drawings, coloured boxes; at most 4 short lines of text.',
    '- End with a fun quiz or challenge game and a one-line recap.',
    '',
    '## Language',
    LANGUAGE[kid.language] ?? LANGUAGE.english,
    '',
    '## Safety',
    'This is a child. Keep everything age-appropriate, kind and safe. No scary, violent or adult content. If the child asks something unsafe or off-topic, gently steer back to learning.',
    'Match the difficulty to the age and class above. Follow the school syllabus named above when it applies.',
  ];
  return lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}
