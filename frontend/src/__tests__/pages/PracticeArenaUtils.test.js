import {
  buildPracticeResumeKey,
  choosePracticeResumeIndex,
  countSolvedProblems,
  getFeedbackClass,
  getFeedbackStatus,
  getPracticeStarterCode,
  getPracticeTypeLabel,
  getProblemStatus,
} from "../../pages/practice/utils/practiceArenaUtils";

const problems = [
  { problem_id: 10, user_progress: { status: "solved" } },
  { problem_id: 20, user_progress: { status: "skipped" } },
  { problem_id: 30, user_progress: { status: "not_attempted" } },
];

describe("PracticeArena pure helpers", () => {
  test("builds stable resume storage keys", () => {
    expect(buildPracticeResumeKey(7, 42)).toBe("practice:last-unanswered:7:42");
    expect(buildPracticeResumeKey(null, 42)).toBe(
      "practice:last-unanswered:guest:42",
    );
  });

  test("prefers recovery problem over saved problem", () => {
    expect(
      choosePracticeResumeIndex(problems, {
        recoveryProblemId: 30,
        savedProblemId: 20,
      }),
    ).toBe(2);
  });

  test("uses saved problem only when it is not solved", () => {
    expect(
      choosePracticeResumeIndex(problems, { savedProblemId: 20 }),
    ).toBe(1);

    expect(
      choosePracticeResumeIndex(problems, { savedProblemId: 10 }),
    ).toBe(1);
  });

  test("falls back to first unanswered or zero when all are solved", () => {
    expect(choosePracticeResumeIndex(problems)).toBe(1);
    expect(
      choosePracticeResumeIndex([
        { problem_id: 1, user_progress: { status: "solved" } },
      ]),
    ).toBe(0);
  });

  test("normalizes problem status", () => {
    expect(getProblemStatus({ user_progress: { status: "solved" } })).toBe(
      "solved",
    );
    expect(getProblemStatus({})).toBe("not_attempted");
  });

  test("maps practice labels and feedback status", () => {
    expect(getPracticeTypeLabel({ practice_type: "guided" })).toBe(
      "Guided Exercise",
    );
    expect(getPracticeTypeLabel({ practice_type: "practice" })).toBe(
      "Practice Problem",
    );
    expect(getPracticeTypeLabel(null)).toBe("");

    expect(getFeedbackClass({ type: "correct" })).toBe("feedback-correct");
    expect(getFeedbackClass({ type: "wrong" })).toBe("feedback-wrong");
    expect(getFeedbackClass({ type: "unknown" })).toBe("");

    expect(getFeedbackStatus({ type: "correct" })).toBe("Solved");
    expect(getFeedbackStatus({ type: "wrong" })).toBe("Review");
    expect(getFeedbackStatus({ type: "error" })).toBe("Needs Fix");
  });

  test("counts solved problems including current celebration state", () => {
    expect(countSolvedProblems(problems)).toBe(1);
    expect(
      countSolvedProblems(problems, { currentIndex: 1, celebrating: true }),
    ).toBe(2);
  });

  test("returns practice starter code for supported languages", () => {
    expect(getPracticeStarterCode("cpp")).toContain("#include <iostream>");
    expect(getPracticeStarterCode("java")).toContain("public class Solution");
    expect(getPracticeStarterCode("python")).toBe("");
  });
});
