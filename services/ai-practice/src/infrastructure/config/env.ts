import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

loadDotenv();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3100),
  HOST: z.string().min(1).default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  INTERNAL_SERVICE_SECRET: z.string().default('dev-internal-secret'),
  IAM_JWT_SECRET: z.string().default('dev-iam-jwt-secret-change-in-prod'),
  PAYMENT_CALLBACK_SECRET: z.string().default('dev-payment-callback-secret-change-in-prod'),
  MYSQL_HOST: z.string().default('127.0.0.1'),
  MYSQL_PORT: z.coerce.number().int().positive().default(3306),
  MYSQL_DATABASE: z.string().default('hxxt_test'),
  MYSQL_USER: z.string().default('root'),
  MYSQL_PASSWORD: z.string().default(''),
  REDIS_HOST: z.string().default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().default(''),
  REDIS_DB: z.coerce.number().int().min(0).default(1),
  LLM_PROVIDER: z.enum(['qwen', 'deepseek', 'doubao']).default('qwen'),
  QWEN_API_KEY: z.string().default(''),
  QWEN_MODEL: z.string().default('qwen-plus'),
  QWEN_TTS_MODEL: z.string().default('qwen-audio-3.1-tts-plus'),
  DEEPSEEK_API_KEY: z.string().default(''),
  DEEPSEEK_MODEL: z.string().default('deepseek-chat'),
  DOUBAO_API_KEY: z.string().default(''),
  DOUBAO_MODEL: z.string().default('doubao-1-5-pro-32k-250115'),
  PRIVATE_LLM_BASE_URL: z.string().default('http://127.0.0.1:8000/v1'),
  PRIVATE_LLM_API_KEY: z.string().default(''),
  PRIVATE_LLM_MODEL: z.string().default('private-qwen2.5-14b'),
  ASR_API_BASE_URL: z.string().default(''),
  ASR_API_KEY: z.string().default(''),
  TTS_API_BASE_URL: z.string().default(''),
  TTS_API_KEY: z.string().default(''),
  DIFY_BASE_URL: z.string().default(''),
  DIFY_SCORING_API_KEY: z.string().default(''),
  LIVEKIT_URL: z.string().default(''),
  LIVEKIT_API_KEY: z.string().default(''),
  LIVEKIT_API_SECRET: z.string().default(''),
  AVATAR_ENGINE_URL: z.string().default('http://127.0.0.1:3200'),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(rawEnv: Record<string, string | undefined> = process.env): AppConfig {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  return parsed.data;
}
