export const JUDGE_LABELS = {
  CORRECT: "Accepted",
  WRONG_ANSWER: "Wrong Answer",
  SYNTAX_ERROR: "Syntax Error",
  RUNTIME_ERROR: "Runtime Error",
  TIME_LIMIT_EXCEEDED: "Time Limit Exceeded",
  OUTPUT_LIMIT_EXCEEDED: "Output Limit Exceeded",
  UNSUPPORTED_LANGUAGE: "Unsupported Language",
  BLOCKED: "Blocked",
};

export const SUBMISSION_PROGRESS_COPY = {
  queued: {
    label: "Queued",
    message: "Your submission is queued and waiting for the judge.",
  },
  compiling: {
    label: "Compiling",
    message: "Preparing and compiling your code.",
  },
  running: {
    label: "Running Tests",
    message: "Running visible and hidden tests.",
  },
  judging: {
    label: "Judging",
    message: "Checking results and resolving the round.",
  },
  complete: {
    label: "Finalizing",
    message: "Submission complete. Loading the result.",
  },
  failed: {
    label: "Judge Error",
    message: "The judge could not finish this submission.",
  },
};

export const getJudgeLabel = (judge, fallbackStatus) => {
  const status = judge?.status || fallbackStatus;
  return JUDGE_LABELS[status] || status || "Submission Result";
};
