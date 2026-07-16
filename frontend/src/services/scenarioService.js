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
