import { GoogleGenAI } from '@google/genai';
import { AppError } from '../utils/AppError.js';

const DEFAULT_MODEL = 'gemini-3.1-flash-lite';

const sanitizeEnvValue = (value) => {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
};

let clientFactory = (apiKey) => new GoogleGenAI({ apiKey });

export const __setGeminiClientFactoryForTest = (factory) => {
  clientFactory = typeof factory === 'function' ? factory : (apiKey) => new GoogleGenAI({ apiKey });
};

export const getGeminiConfig = () => {
  const apiKey = sanitizeEnvValue(process.env.GEMINI_API_KEY || '');
  const model = sanitizeEnvValue(process.env.GEMINI_MODEL || '') || DEFAULT_MODEL;
  return { apiKey, model };
};

export const isGeminiConfigured = () => Boolean(getGeminiConfig().apiKey);

const mapGeminiError = (err, model) => {
  if (err instanceof AppError) return err;

  const status = err?.status || err?.statusCode || err?.response?.status;
  const rawMessage = String(err?.message || err?.error?.message || '');
  const lower = rawMessage.toLowerCase();

  if (status === 429 || lower.includes('429') || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return new AppError(
      'Gemini AI rate limit reached. Please wait a moment and try again.',
      429,
      'GEMINI_RATE_LIMIT'
    );
  }

  if (status === 404 || lower.includes('not_found') || lower.includes('is not found')) {
    return new AppError(
      `Gemini model "${model}" was not found or is unavailable. Check GEMINI_MODEL in server/.env.`,
      502,
      'GEMINI_MODEL_NOT_FOUND'
    );
  }

  if (status === 503 || lower.includes('unavailable') || lower.includes('overloaded')) {
    return new AppError(
      `Gemini model "${model}" is temporarily overloaded (503). Please try again in a moment.`,
      503,
      'GEMINI_UNAVAILABLE'
    );
  }

  if (
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid api key') ||
    lower.includes('permission_denied') ||
    status === 403 ||
    status === 401
  ) {
    return new AppError(
      'Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in server/.env.',
      502,
      'GEMINI_INVALID_KEY'
    );
  }

  return new AppError(
    'Gemini AI request failed. Please try again in a moment.',
    502,
    'GEMINI_REQUEST_FAILED'
  );
};

export const askGemini = async (prompt, { system, json = false } = {}) => {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    throw new AppError('GEMINI_API_KEY is not set', 503, 'TRANSLATION_NOT_CONFIGURED');
  }

  try {
    const ai = clientFactory(apiKey);
    const config = {
      temperature: 0.1,
    };
    if (system) {
      config.systemInstruction = system;
    }
    if (json) {
      config.responseMimeType = 'application/json';
    }

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config,
    });

    const text = typeof response?.text === 'string' ? response.text : '';
    if (!text.trim()) {
      throw new AppError(
        'Gemini returned an empty response. Your original code was preserved.',
        502,
        'TRANSLATION_EMPTY'
      );
    }

    return text;
  } catch (err) {
    const mapped = mapGeminiError(err, model);
    if (process.env.NODE_ENV !== 'test') {
      console.error('[Gemini Error]', {
        code: mapped.code,
        model,
        rawStatus: err?.status || err?.statusCode || null,
        rawMessage: err?.message || mapped.message,
      });
    }
    throw mapped;
  }
};
