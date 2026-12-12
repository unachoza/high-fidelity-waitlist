export type Condition =
  | { op: 'always' }
  | { op: 'all'; rules: Condition[] }
  | { op: 'any' | 'someExcept' | 'answeredWithout' | 'without'; questionId: string; ids: string[] };
export interface Option { id: string; label: string; description?: string; image?: string; exclusive?: boolean; showWhen?: Condition }
export interface Question {
  id: string; prompt: string; type: 'single' | 'multi' | 'text'; optional: boolean;
  rankable: boolean; options: Option[]; hint?: string; heading?: string; image?: string;
  rankingPrompt?: string; condition?: string; showWhen?: Condition;
}
export interface MainQuestion extends Question { section: string; followups: Question[] }
export interface Questionnaire { id: string; version: string; cohort: string; questions: MainQuestion[]; postSubmit: { prompt: string; options: string[]; waitlistUrl: string } }
export type AnswerStatus = 'draft' | 'done' | 'skipped';
export interface Answer { selectedOptionIds: string[]; rankedOptionIds: string[]; text: string; otherText: string; status: AnswerStatus }
export type Answers = Record<string, Answer>;
export interface ResearchPayload {
  questionnaireId: string; version: string; cohort: string; campaign: string;
  submissionId: string; elapsedSeconds: number; answers: Answers;
  /** Honeypot: always empty for people. Hidden from users and assistive tech. */
  website?: string;
  /** Optional tester email, only when the participant chooses to share it. */
  email?: string;
}
