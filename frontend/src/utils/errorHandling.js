const looksLikeStackTrace = (value = "") =>
  /\n\s*at\s+/.test(value) ||
  /(?:Error|TypeError|ReferenceError|SyntaxError):/.test(value) ||
  /webpack-internal:|node_modules|\.js:\d+:\d+/.test(value);

const safeMessage = (value, fallback) => {
  if (typeof value !== "string" || !value.trim()) return "";
  if (looksLikeStackTrace(value)) return fallback;
  return value;
};

export const getErrorMessage = (error, fallback = "Something went wrong.") => {
  if (!error) return fallback;

  if (typeof error === "string") return safeMessage(error, fallback) || fallback;

  const responseData = error.response?.data;

  const userMessage = safeMessage(error.userMessage, fallback);
  if (userMessage) {
    return userMessage;
  }

  if (error.message === "Duplicate request") {
    return "That action is already in progress. Please wait a moment.";
  }

  if (!error.response && error.request) {
    return "Cannot connect to the server. Please check your connection and try again.";
  }

  const responseMessage = safeMessage(responseData?.message, fallback);
  if (responseMessage) {
    return responseMessage;
  }

  const nestedResponseMessage = safeMessage(responseData?.error?.message, fallback);
  if (nestedResponseMessage) {
    return nestedResponseMessage;
  }

  const errorMessage = safeMessage(error.message, fallback);
  if (errorMessage) {
    return errorMessage;
  }

  return fallback;
};

export const getErrorCode = (error) =>
  error?.response?.data?.error?.code ||
  error?.response?.data?.error ||
  error?.code ||
  "";

export const buildErrorDetails = (error) => {
  const details = [];
  const code = getErrorCode(error);
  const status = error?.response?.status;
  const requestId = error?.response?.data?.requestId;

  if (code) details.push({ label: "Code", value: code });
  if (status) details.push({ label: "Status", value: status });
  if (requestId) details.push({ label: "Request ID", value: requestId });

  return details;
};
