import type { PersonaId } from './personas';

/** How the classroom reaches an AI model. */
export type AiMode = 'chatgpt' | 'claude' | 'api';

export interface AiConfig {
  mode: AiMode;
  /** API mode: any OpenAI-compatible endpoint, e.g. https://api.openai.com/v1 */
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  /** Subscription modes: optional model alias passed to the CLI (e.g. sonnet, opus). */
  cliModel?: string;
  updatedAt?: string;
}

export interface KidProfile {
  id: string;
  name: string;
  age: number;
  grade: string;
  board: string;
  language: 'english' | 'tanglish' | 'tamil';
  subjects: string[];
  strong: string[];
  needsHelp: string[];
  interests: string;
  persona: PersonaId;
  /** For the Akka/Anna persona: which one the child prefers. */
  tutorGender?: 'akka' | 'anna';
  /** Natural voice ids (see lib/vz/voices.ts) for female and male teachers. */
  voiceFemale?: string;
  voiceMale?: string;
  avatar: string;
  createdAt: string;
}

export interface VzStore {
  version: 1;
  ai?: AiConfig;
  kids: KidProfile[];
  activeKidId?: string;
}

/** What the browser is allowed to see (never the API key). */
export interface VzPublicState {
  configured: boolean;
  ai?: Omit<AiConfig, 'apiKey'> & { hasApiKey: boolean; apiKeyHint?: string };
  kids: KidProfile[];
  activeKidId?: string;
  helperUrl: string;
}
