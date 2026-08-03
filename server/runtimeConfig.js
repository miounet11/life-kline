import 'dotenv/config';

// New deployments use AI_* names. The previous API_* names remain supported
// so existing servers can upgrade without a flag day.
export const AI_BASE_URL = (process.env.AI_BASE_URL || process.env.API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
export const AI_API_KEY = process.env.AI_API_KEY || process.env.API_KEY || '';
export const AI_MODEL = process.env.AI_MODEL || process.env.DEFAULT_MODEL || 'gemini-3-pro-preview';

export const getAiConfig = () => ({
  baseUrl: AI_BASE_URL,
  apiKey: AI_API_KEY,
  model: AI_MODEL,
});
