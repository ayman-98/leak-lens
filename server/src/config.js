import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5050),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(20),
  MAX_EXTRACTED_MB: z.coerce.number().positive().default(100),
  MAX_FILES: z.coerce.number().int().positive().default(5000),
  MAX_FILE_SIZE_KB: z.coerce.number().positive().default(1024),
  SCAN_TTL_MINUTES: z.coerce.number().positive().default(30),
  GITHUB_TOKEN: z.string().optional().default(''),
  DATABASE_URL: z.string().optional().default(''),
  DIRECT_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  ADMIN_EMAIL: z.string().optional().default(''),
  ADMIN_PASSWORD: z.string().optional().default(''),
  IP_HASH_SALT: z.string().optional().default(''),
  FINGERPRINT_SECRET: z.string().optional().default(''),
  MAX_HISTORY_COMMITS: z.coerce.number().int().positive().default(500),
  MAX_HISTORY_DIFF_MB: z.coerce.number().positive().default(50),
  HISTORY_TIMEOUT_SECONDS: z.coerce.number().positive().default(90),
  MAX_REPO_SIZE_MB: z.coerce.number().positive().default(150),
  OSV_MAX_PACKAGES: z.coerce.number().int().positive().default(200),
  OSV_TIMEOUT_SECONDS: z.coerce.number().positive().default(15),
  OSV_BATCH_SIZE: z.coerce.number().int().positive().default(100),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const env = parsed.data;

export const config = {
  port: env.PORT,
  clientUrl: env.CLIENT_URL.trim(),
  clientUrls: env.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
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
  databaseUrl: env.DATABASE_URL.trim(),
  directUrl: env.DIRECT_URL.trim(),
  jwtSecret: env.JWT_SECRET.trim(),
  adminEmail: env.ADMIN_EMAIL.trim().toLowerCase(),
  adminPassword: env.ADMIN_PASSWORD.trim(),
  ipHashSalt: env.IP_HASH_SALT.trim(),
  fingerprintSecret: env.FINGERPRINT_SECRET.trim(),
  maxHistoryCommits: env.MAX_HISTORY_COMMITS,
  maxHistoryDiffMb: env.MAX_HISTORY_DIFF_MB,
  maxHistoryDiffBytes: Math.floor(env.MAX_HISTORY_DIFF_MB * 1024 * 1024),
  historyTimeoutSeconds: env.HISTORY_TIMEOUT_SECONDS,
  historyTimeoutMs: Math.floor(env.HISTORY_TIMEOUT_SECONDS * 1000),
  maxRepoSizeMb: env.MAX_REPO_SIZE_MB,
  maxRepoSizeBytes: Math.floor(env.MAX_REPO_SIZE_MB * 1024 * 1024),
  osvMaxPackages: env.OSV_MAX_PACKAGES,
  osvTimeoutSeconds: env.OSV_TIMEOUT_SECONDS,
  osvTimeoutMs: Math.floor(env.OSV_TIMEOUT_SECONDS * 1000),
  osvBatchSize: env.OSV_BATCH_SIZE,
  maxTextBytes: 500 * 1024,
  scanTimeoutMs: 60 * 1000,
};
