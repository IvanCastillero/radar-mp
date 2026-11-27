// Rutas del MVP. El prototipo no las llama: quedan escritas para que el MVP
// sepa qué reemplazar en el service. Sin /api: el baseURL ya lo incluye.
const BASE = "/radar-mp";

/** Rutas del módulo Radar MP. Los ids viajan cifrados en el MVP. */
export const radarMpEndpoints = {
  getMe: "/auth/me",
  getClients: `${BASE}/clients`,
  getRecommendations: (encryptedClientId) => `${BASE}/clients/${encryptedClientId}/recommendations`,
  saveClassification: (encryptedId) => `${BASE}/recommendations/${encryptedId}/classification`,
  searchProposals: (encryptedClientId) => `${BASE}/clients/${encryptedClientId}/proposal-searches`,
  getSessionSummary: `${BASE}/session-summary`,
  getCostAssumptions: () => `${BASE}/cost-assumptions`,
  getCostEstimates: (encryptedClientId) => `${BASE}/clients/${encryptedClientId}/cost-estimates`,
  // PUT en el MVP.
  saveCostAdjustment: (encryptedRecommendationId) => `${BASE}/recommendations/${encryptedRecommendationId}/cost-adjustment`,
  // PUT en el MVP.
  saveCostRating: (encryptedRecommendationId) => `${BASE}/recommendations/${encryptedRecommendationId}/cost-rating`,
  getCostSummary: () => `${BASE}/cost-summary`,
  exportCostSummary: () => `${BASE}/cost-summary/export`,
};
