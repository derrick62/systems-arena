import api from "./api";

export const listScenarios = async () => {
  const response = await api.getDeduped("/api/scenarios");
  return response.data?.data || [];
};

export const getScenario = async (slug) => {
  const response = await api.getDeduped(`/api/scenarios/${encodeURIComponent(slug)}`);
  return response.data?.data || null;
};

export const startScenarioSession = async (slug) => {
  const response = await api.post(`/api/scenarios/${encodeURIComponent(slug)}/sessions`);
  return response.data?.data || null;
};

export const getIncidentSession = async (publicId) => {
  const response = await api.getDeduped(`/api/scenarios/sessions/${encodeURIComponent(publicId)}`);
  return response.data?.data || null;
};

export const listActiveIncidentSessions = async () => {
  const response = await api.getDeduped("/api/scenarios/sessions/active");
  return response.data?.data || [];
};

const idempotencyKey = (action) =>
  `${action}:${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`}`;

export const transitionIncidentSession = async (publicId, toStatus, reason = null) => {
  const response = await api.post(`/api/scenarios/sessions/${encodeURIComponent(publicId)}/transitions`, {
    toStatus,
    reason,
    idempotencyKey: idempotencyKey(`transition-${toStatus}`),
  });
  return response.data?.data || null;
};

export const abandonIncidentSession = async (publicId, reason = null) => {
  const response = await api.post(`/api/scenarios/sessions/${encodeURIComponent(publicId)}/abandon`, {
    reason,
    idempotencyKey: idempotencyKey("abandon"),
  });
  return response.data?.data || null;
};

export const getScenarioRuntime = async (publicId) => {
  const response = await api.getDeduped(`/api/scenarios/sessions/${encodeURIComponent(publicId)}/runtime`);
  return response.data?.data || null;
};

export const resetScenarioRuntime = async (publicId) => {
  const response = await api.post(`/api/scenarios/sessions/${encodeURIComponent(publicId)}/runtime/reset`);
  return response.data?.data || null;
};
