import { askGemini, isGeminiConfigured } from '../ai/gemini.js';
import { AppError } from '../utils/AppError.js';

const LANGUAGE_LABELS = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  cpp: 'C++',
  c: 'C',
  java: 'Java',
  json: 'JSON',
  markdown: 'Markdown',
  html: 'HTML',
  css: 'CSS',
  plaintext: 'Plain Text',
};

export const getTranslationStatus = () => {
  const configured = isGeminiConfigured();
  return {
    configured,
    provider: configured ? 'gemini' : null,
  };
};

export const stripMarkdownFences = (text = '') => {
  let cleaned = String(text).trim();
  const fullFence = cleaned.match(/^```[a-zA-Z0-9_+-]*\r?\n([\s\S]*?)\r?\n```\s*$/);
  if (fullFence) {
    return fullFence[1].trim();
  }
  cleaned = cleaned.replace(/^```[a-zA-Z0-9_+-]*\r?\n/, '');
  cleaned = cleaned.replace(/\r?\n```\s*$/, '');
  return cleaned.trim();
};

export const translateCode = async ({ sourceLanguage, targetLanguage, code }) => {
  if (sourceLanguage === targetLanguage) {
    return {
      translatedCode: code,
      sourceLanguage,
      targetLanguage,
      provider: 'noop',
    };
  }

  const fromLabel = LANGUAGE_LABELS[sourceLanguage] || sourceLanguage;
  const toLabel = LANGUAGE_LABELS[targetLanguage] || targetLanguage;

  const prompt = [
    `Convert this ${fromLabel} code to ${toLabel}. Keep the same logic and input/output behavior. Return only the code, no markdown fences, no explanation.`,
    '',
    code,
  ].join('\n');

  const rawOutput = await askGemini(prompt);
  const translatedCode = stripMarkdownFences(rawOutput);

  if (!translatedCode) {
    throw new AppError(
      'Gemini returned an empty response. Your original code was preserved.',
      502,
      'TRANSLATION_EMPTY'
    );
  }

  return {
    translatedCode,
    sourceLanguage,
    targetLanguage,
    provider: 'gemini',
  };
};
