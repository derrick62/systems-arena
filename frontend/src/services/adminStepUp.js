import api from "./api";

const STEP_UP_TOKEN_KEY = "systemsArena.adminStepUpToken";

const isStepUpRequired = (error) =>
  error?.response?.status === 401 &&
  error?.response?.data?.error === "ADMIN_STEP_UP_REQUIRED";

export const getAdminStepUpToken = () =>
  sessionStorage.getItem(STEP_UP_TOKEN_KEY);

export const clearAdminStepUpToken = () => {
  sessionStorage.removeItem(STEP_UP_TOKEN_KEY);
};

export const adminStepUpConfig = (token = getAdminStepUpToken()) => ({
  headers: token ? { "x-admin-step-up-token": token } : {},
});

const confirmAdminPassword = async (password) => {
  const response = await api.post("/api/admin/step-up", { password });
  const token = response.data?.data?.token;
  if (!token) {
    throw new Error("Admin confirmation did not return a token.");
  }

  sessionStorage.setItem(STEP_UP_TOKEN_KEY, token);
  return token;
};

const promptForPassword = (reason) => {
  if (window.__systemsArenaAdminStepUpPromptMounted) {
    return new Promise((resolve, reject) => {
      window.dispatchEvent(
        new CustomEvent("admin-step-up:request", {
          detail: { reason, confirm: confirmAdminPassword, resolve, reject },
        }),
      );
    });
  }

  const error = new Error("Admin confirmation is unavailable on this screen.");
  error.userMessage = "Admin confirmation is unavailable. Refresh the admin console and try again.";
  throw error;
};

export const requestAdminStepUp = async (reason) => {
  const password = promptForPassword(reason);
  if (!password) {
    const error = new Error("Admin confirmation cancelled.");
    error.userMessage = "Admin confirmation cancelled.";
    throw error;
  }

  if (typeof password === "string") {
    return confirmAdminPassword(password);
  }

  return password;
};

export const withAdminStepUp = async (operation, reason) => {
  try {
    return await operation(getAdminStepUpToken());
  } catch (error) {
    if (!isStepUpRequired(error)) throw error;
  }

  clearAdminStepUpToken();
  const token = await requestAdminStepUp(reason);
  return operation(token);
};
