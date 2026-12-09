import { stackAnswers } from "../../../../../integrations/src/stackexchange/payload.ts";

export const NO_ANSWERS = "No answers";

export type AnswersViewModel =
  | { empty: true; title: string }
  | {
      empty: false;
      title: string;
      headers: readonly string[];
      rows: readonly (readonly string[])[];
    };

export function answersViewModel(payload: unknown): AnswersViewModel {
  const answers = stackAnswers(payload);
  if (answers.length < 1) {
    return { empty: true, title: NO_ANSWERS };
  }
  return {
    empty: false,
    title: "",
    headers: ["Answer", "Score"],
    rows: answers.map((answer) => [
      answer.title,
      answer.score === undefined ? "" : String(answer.score),
    ]),
  };
}
