const parseJson = (value) => {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
};

const normalizeExpectedOutput = (expectedOutput) => {
  if (expectedOutput === undefined || expectedOutput === null) return "";
  if (typeof expectedOutput !== "string") return String(expectedOutput);

  const trimmed = expectedOutput.trim();
  if (trimmed === "") return "";

  const parsed = parseJson(trimmed);
  if (parsed === undefined) return trimmed;
  if (Array.isArray(parsed) || (parsed !== null && typeof parsed === "object")) {
    return JSON.stringify(parsed);
  }
  return String(parsed);
};

const normalizeOutput = (output) => {
  if (!output) return "";

  return output
    .trim()
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "");
};

const formatStdin = (inputData) => {
  if (!inputData) return "";

  const parsed = parseJson(inputData);
  if (parsed === undefined) return inputData;
  if (parsed === null) return "";

  if (typeof parsed === "object" && !Array.isArray(parsed)) {
    return Object.values(parsed)
      .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
      .join("\n");
  }

  if (Array.isArray(parsed)) {
    return parsed
      .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
      .join("\n");
  }

  return String(parsed);
};

const sanitizeExecutionError = (error, { runDir = "", language = "cpp" } = {}) => {
  if (!error) return "An unknown error occurred.";

  let sanitized = String(error);

  if (runDir) {
    sanitized = sanitized.replaceAll(runDir, "");
  }

  sanitized = sanitized
    .replace(/\/tmp\/piston-[a-zA-Z0-9]+\//g, "")
    .replace(/\/tmp\/livecode_cpp_[a-f0-9-]+\//gi, "")
    .replace(/\/tmp\/[^/\s]+\/solution\.cpp/gi, "solution.cpp")
    .replace(/\/[a-zA-Z0-9/._-]+\/([a-zA-Z0-9._-]+\.(cpp|java|py|js))/g, "$1")
    .replace(/[A-Z]:\\[^:\n]+\\solution\.cpp/gi, "solution.cpp")
    .replace(/C:\\Users\\[^\\]+\\[^\\]+\\[^\\]+\\/gi, "")
    .replace(/[A-Z]:\\[^\\]+\\[^\\]+\\[^\\]+\\/gi, "");

  if (language === "cpp" || language === "c++") {
    if (sanitized.includes("undefined reference")) {
      sanitized += "\n\nHint: Check that all functions you call are defined. Did you forget to implement a function or miss an #include?";
    }
    if (sanitized.includes("was not declared in this scope")) {
      sanitized += "\n\nHint: This variable or function hasn't been declared. Check for typos or missing declarations.";
    }
    if (sanitized.includes("expected ';'") || sanitized.includes("expected '}'")) {
      sanitized += "\n\nHint: Missing semicolon or closing brace. Check your syntax carefully.";
    }
  }

  if (language === "python") {
    if (sanitized.includes("NameError")) {
      sanitized += "\n\nHint: You're using a variable that hasn't been defined. Check for typos in variable names.";
    }
    if (sanitized.includes("IndentationError")) {
      sanitized += "\n\nHint: Python requires consistent indentation. Check that your code blocks are properly aligned.";
    }
  }

  return sanitized.trim();
};

module.exports = {
  parseJson,
  normalizeExpectedOutput,
  normalizeOutput,
  formatStdin,
  sanitizeExecutionError,
};
