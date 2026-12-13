import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5050),
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(20),
  MAX_EXTRACTED_MB: z.coerce.number().positive().default(100),
  MAX_FILES: z.coerce.number().int().positive().default(5000),
  MAX_FILE_SIZE_KB: z.coerce.number().positive().default(1024),
  SCAN_TTL_MINUTES: z.coerce.number().positive().default(30),
  GITHUB_TOKEN: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

export const config = {
  port: env.PORT,
  clientUrl: env.CLIENT_URL,
  maxUploadBytes: Math.floor(env.MAX_UPLOAD_MB * 1024 * 1024),
  maxUploadMb: env.MAX_UPLOAD_MB,
  maxExtractedBytes: Math.floor(env.MAX_EXTRACTED_MB * 1024 * 1024),
  maxExtractedMb: env.MAX_EXTRACTED_MB,
  maxFiles: env.MAX_FILES,
  maxFileSizeBytes: Math.floor(env.MAX_FILE_SIZE_KB * 1024),
  maxFileSizeKb: env.MAX_FILE_SIZE_KB,
  scanTtlMs: Math.floor(env.SCAN_TTL_MINUTES * 60 * 1000),
  scanTtlMinutes: env.SCAN_TTL_MINUTES,
  githubToken: env.GITHUB_TOKEN.trim(),
  maxTextBytes: 500 * 1024,
  scanTimeoutMs: 60 * 1000,
};
