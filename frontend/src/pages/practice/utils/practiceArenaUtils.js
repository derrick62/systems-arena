export const PRACTICE_LANGUAGE_TEMPLATES = {
  cpp: {
    prefix: `#include <iostream>
#include <vector>
#include <string>
using namespace std;
`,
    suffix: `int main() {
    // Write your code here
    return 0;
}`,
  },
  java: {
    prefix: `import java.util.*;

public class Solution {
`,
    suffix: `    public static void main(String[] args) {
        // Write your code here

    }
}`,
  },
};

export const PRACTICE_PROGRESS = {
  compiling: {
    label: "Compiling",
    message: "Preparing your code for the checks.",
  },
  running: {
    label: "Running",
    message: "Running visible test cases.",
  },
  judging: {
    label: "Judging",
    message: "Checking results and building feedback.",
  },
};

export const getPracticeStarterCode = (language) => {
  const template = PRACTICE_LANGUAGE_TEMPLATES[language];
  return template ? `${template.prefix}\n${template.suffix}` : "";
};

export const buildPracticeResumeKey = (userId, conceptId) =>
  `practice:last-unanswered:${userId || "guest"}:${conceptId}`;

export const getProblemStatus = (item) =>
  item?.user_progress?.status || "not_attempted";

export const choosePracticeResumeIndex = (
  items,
  { recoveryProblemId, savedProblemId } = {},
) => {
  if (!items.length) return 0;

  if (recoveryProblemId) {
    const recoveryIndex = items.findIndex(
      (item) => String(item.problem_id) === String(recoveryProblemId),
    );
    if (recoveryIndex >= 0) return recoveryIndex;
  }

  if (savedProblemId) {
    const savedIndex = items.findIndex(
      (item) =>
        String(item.problem_id) === String(savedProblemId) &&
        getProblemStatus(item) !== "solved",
    );

    if (savedIndex >= 0) return savedIndex;
  }

  const firstUnanswered = items.findIndex(
    (item) => getProblemStatus(item) !== "solved",
  );

  return firstUnanswered >= 0 ? firstUnanswered : 0;
};

export const getPracticeTypeLabel = (problem) => {
  if (!problem) return "";
  switch (problem.practice_type) {
    case "guided":
      return "Guided Exercise";
    case "practice":
      return "Practice Problem";
    default:
      return "Practice";
  }
};

export const getFeedbackClass = (feedback) => {
  if (!feedback) return "";
  switch (feedback.type) {
    case "correct":
      return "feedback-correct";
    case "wrong":
      return "feedback-wrong";
    case "error":
      return "feedback-error";
    case "timeout":
      return "feedback-timeout";
    default:
      return "";
  }
};

export const getFeedbackStatus = (feedback) => {
  if (feedback?.type === "correct") return "Solved";
  if (feedback?.type === "wrong") return "Review";
  return "Needs Fix";
};

export const countSolvedProblems = (
  problems,
  { currentIndex, celebrating } = {},
) =>
  problems.filter(
    (problem, index) =>
      getProblemStatus(problem) === "solved" ||
      (index === currentIndex && celebrating),
  ).length;
