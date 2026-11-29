import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENV_PATH = path.resolve(__dirname, '../../.env');

dotenv.config({ path: ENV_PATH, override: true });

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173'];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrls: parseOrigins(process.env.CLIENT_URL),
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-fallback-secret-do-not-use-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  judge0: {
    apiUrl: (process.env.JUDGE0_API_URL || '').replace(/\/+$/, ''),
    apiKey: process.env.JUDGE0_API_KEY || '',
    apiHost: process.env.JUDGE0_API_HOST || '',
  },
};

export const isJudge0Configured = () => {
  const apiUrl = (process.env.JUDGE0_API_URL ?? env.judge0.apiUrl ?? '').replace(/\/+$/, '');
  const apiKey = process.env.JUDGE0_API_KEY ?? env.judge0.apiKey ?? '';
  return Boolean(apiUrl && (apiKey || !apiUrl.includes('rapidapi.com')));
};
