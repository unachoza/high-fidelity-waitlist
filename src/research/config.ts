import raw from './questionnaire.json';
import type { Questionnaire } from './types';
// JSON is the single content source. Structural and dependency checks are in tests/research-config.test.mjs.
export const questionnaire = raw as Questionnaire;
