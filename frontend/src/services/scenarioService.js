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

export const listScenarioEvidence = async (publicId, filters = {}) => {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") query.set(key, value);
  });
  const suffix = query.toString() ? `?${query.toString()}` : "";
  const response = await api.getDeduped(`/api/scenarios/sessions/${encodeURIComponent(publicId)}/evidence${suffix}`);
  return response.data?.data || [];
};

const sessionPath = (publicId, suffix) => `/api/scenarios/sessions/${encodeURIComponent(publicId)}${suffix}`;
export const getEngineeringWorkspace = async (id) => (await api.getDeduped(sessionPath(id,"/workspace"))).data?.data;
export const runControlledAction = async (id,type,payload) => (await api.post(sessionPath(id,"/actions"),{type,payload})).data?.data;
export const getIncidentNotebook = async (id) => (await api.getDeduped(sessionPath(id,"/notebook"))).data?.data;
export const addIncidentHypothesis = async (id,statement,status="proposed") => (await api.post(sessionPath(id,"/notebook/hypotheses"),{statement,status})).data?.data;
export const updateIncidentHypothesis = async (id,hypothesisId,status) => (await api.post(sessionPath(id,`/notebook/hypotheses/${hypothesisId}/status`),{status})).data?.data;
export const addIncidentNote = async (id,body) => (await api.post(sessionPath(id,"/notebook/notes"),{body})).data?.data;
export const attachIncidentEvidence = async (id,evidenceId,annotation="") => (await api.post(sessionPath(id,"/notebook/evidence"),{evidenceId,annotation})).data?.data;
export const useIncidentHint = async (id,hintId) => (await api.post(sessionPath(id,"/notebook/hints"),{hintId})).data?.data;
export const verifyIncidentRecovery = async (id,idempotencyKey=`verify:${globalThis.crypto?.randomUUID?.()||Date.now()}`) => (await api.post(sessionPath(id,"/verify"),{idempotencyKey})).data?.data;
export const submitIncidentReport = async (id,report) => (await api.post(sessionPath(id,"/report"),report)).data?.data;
export const getLearnerProgress = async () => (await api.getDeduped("/api/scenarios/progress")).data?.data;
