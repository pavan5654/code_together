import axios from 'axios';
import { env, isJudge0Configured } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// Standard Judge0 CE language IDs
const JUDGE0_LANGUAGE_IDS = {
  javascript: 63, // Node.js
  typescript: 74, // TypeScript
  python: 71, // Python 3
  cpp: 54, // C++ (GCC)
  c: 50, // C (GCC)
  java: 62, // Java (OpenJDK)
};

export const getExecutionStatus = () => ({
  configured: isJudge0Configured(),
  supportedLanguages: Object.keys(JUDGE0_LANGUAGE_IDS),
});

export const executeCode = async ({ language, code, stdin = '' }) => {
  if (!isJudge0Configured()) {
    throw new AppError(
      'Code execution service (Judge0) is not configured. Set JUDGE0_API_URL and JUDGE0_API_KEY in server/.env to enable remote execution.',
      503,
      'EXECUTION_NOT_CONFIGURED'
    );
  }

  const languageId = JUDGE0_LANGUAGE_IDS[language];
  if (!languageId) {
    throw new AppError(`Unsupported execution language: ${language}`, 400, 'UNSUPPORTED_LANGUAGE');
  }

  const apiUrl = (process.env.JUDGE0_API_URL ?? env.judge0.apiUrl ?? '').replace(/\/+$/, '');
  const apiKey = process.env.JUDGE0_API_KEY ?? env.judge0.apiKey ?? '';
  const apiHost = process.env.JUDGE0_API_HOST ?? env.judge0.apiHost ?? '';

  const headers = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['X-RapidAPI-Key'] = apiKey;
    if (apiHost) {
      headers['X-RapidAPI-Host'] = apiHost;
    }
  }

  const url = `${apiUrl}/submissions?base64_encoded=true&wait=true`;

  try {
    const response = await axios.post(
      url,
      {
        language_id: languageId,
        source_code: Buffer.from(code, 'utf8').toString('base64'),
        stdin: Buffer.from(stdin || '', 'utf8').toString('base64'),
      },
      {
        headers,
        timeout: 20000,
      }
    );

    const data = response.data || {};
    const decode = (val) => (val ? Buffer.from(val, 'base64').toString('utf8') : '');

    return {
      stdout: decode(data.stdout),
      stderr: decode(data.stderr),
      compileOutput: decode(data.compile_output),
      message: data.message || '',
      status: data.status || { id: 0, description: 'Unknown' },
      time: data.time ?? null,
      memory: data.memory ?? null,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    const status = err.response?.status || 502;
    const remoteMsg =
      err.response?.data?.message || err.response?.data?.error || err.message || 'Judge0 request failed';
    throw new AppError(`Execution service error: ${remoteMsg}`, status >= 400 ? status : 502, 'EXECUTION_FAILED');
  }
};

