# LeakLens — Secret Leak Checker

> **Upload your code or paste a GitHub repo link — LeakLens tells you which secrets you're about to leak, and how to fix them.**

LeakLens is an in-memory full-stack secret scanner built with Node.js, Express, React, and Tailwind CSS v4. It inspects ZIP archives, public GitHub repositories, and pasted code snippets for exposed API keys, tokens, passwords, cryptographic private keys, and database URLs — returning masked previews, risk scores, and actionable remediation steps without ever writing uploaded code to disk.

---

## Features

- **Three Scan Inputs:**
  - **ZIP Upload:** Drag-and-drop `.zip` archives extracted safely in memory (up to 20 MB).
  - **Public GitHub Repo:** Scan `https://github.com/{owner}/{repo}` (and optional `/tree/{branch}`).
  - **Paste Code:** Scan snippets or configuration files up to 500 KB directly in the browser.
- **20+ Signature Rules + Shannon Entropy:** Detects cloud keys, AI API keys, payment keys, messaging webhooks/tokens, database URLs, PEM private keys, committed `.env` files, and high-entropy strings.
- **Smart False-Positive Filtering:** Skips `node_modules`, lockfiles, minified bundles, binary files, common placeholders (`example`, `your_`, `changeme`, `process.env`, etc.), and lines marked with `leaklens:ignore`. Flags and downgrades findings in test/fixture/mock files.
- **Zero-Exposure Masking:** Raw secrets are never stored, logged, or returned in API responses or exports.
- **Actionable Remediation:** Every finding includes provider-specific rotation steps, official docs links, and before/after environment variable code fixes.
- **Exports:** Download reports as client-generated **PDF**, **JSON**, or **Markdown**.
- **Light & Dark Themes:** Security-focused slate UI with theme toggle.

---

## Screenshots

> _Placeholder screenshots — run the app locally to capture updated UI previews._

- `[Screenshot: Home & Supported Providers]`
- `[Screenshot: Scan Page — ZIP / GitHub / Paste Code]`
- `[Screenshot: Results Dashboard — Risk Gauge, FileTree & Remediation Panel]`

---

## Architecture

```mermaid
flowchart LR
    Client["React + Vite Client (Port 5173)"] -->|HTTPS / REST API| API["Express 4 API (Port 5050)"]
    API --> ZipSource["ZIP Source (In-Memory AdmZip)"]
    API --> GitHubSource["GitHub Source (Zipball Stream)"]
    API --> TextSource["Text Snippet Source"]
    ZipSource --> Scanner["Core Scanner (Rules + Entropy + Filters)"]
    GitHubSource --> Scanner
    TextSource --> Scanner
    Scanner --> Masking["Masking & Risk Score Engine"]
    Masking --> Store["In-Memory TTL Map (30m)"]
    Store --> Reports["UI Dashboard + PDF / JSON / MD Reports"]
```

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Axios, `lucide-react`, `react-hot-toast`, `jsPDF` + `jspdf-autotable`
- **Backend:** Node.js 22 (ES Modules), Express, Multer (`memoryStorage`), `adm-zip`, `zod`, `helmet`, `cors`, `express-rate-limit`, `morgan`
- **Testing:** Vitest + Supertest
- **Storage:** None (in-memory `Map` with 30-minute TTL eviction)

---

## Setup & Run Locally

### 1. Install Dependencies

```bash
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure Environment Variables

Copy `server/.env.example` to `server/.env` and fill in your Supabase Postgres `DATABASE_URL` (plus `DIRECT_URL` if using Supabase pooler for migrations), `JWT_SECRET`, `IP_HASH_SALT`, `FINGERPRINT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Verify `client/.env`:

```env
# client/.env
VITE_API_URL=http://localhost:5050/api
```

### 3. Run Database Migration

Create the `users`, `login_events`, `scan_history`, `scan_fingerprints`, and `finding_dismissals` tables in Supabase Postgres:

```bash
npm run migrate --prefix server
```

### 4. Run Both Servers

```bash
npm run dev
```

- **Backend API:** `http://localhost:5050`
- **Frontend App:** `http://localhost:5173`

### 5. Run Tests & Production Build

```bash
npm test --prefix server
npm run build --prefix client
```

---

## Environment Variables (`server/.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5050` | Express server port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `MAX_UPLOAD_MB` | `20` | Maximum ZIP upload / GitHub zipball size (MB) |
| `MAX_EXTRACTED_MB` | `100` | Maximum total uncompressed archive size (MB) |
| `MAX_FILES` | `5000` | Maximum number of archive entries |
| `MAX_FILE_SIZE_KB` | `1024` | Maximum single text file size scanned (KB) |
| `SCAN_TTL_MINUTES` | `30` | In-memory scan report retention TTL (minutes) |
| `GITHUB_TOKEN` | `""` | Optional GitHub PAT to increase GitHub API rate limits and clone private repos when enabled |
| `MAX_HISTORY_COMMITS` | `500` | Maximum commits scanned per repository when `scanHistory: true` |
| `MAX_HISTORY_DIFF_MB` | `50` | Maximum streamed git diff size scanned before truncating (MB) |
| `HISTORY_TIMEOUT_SECONDS` | `90` | Timeout in seconds for bare clone + history diff scan |
| `MAX_REPO_SIZE_MB` | `150` | Maximum bare repository clone size allowed (MB) |
| `OSV_MAX_PACKAGES` | `200` | Maximum dependency packages queried per scan via OSV.dev |
| `OSV_TIMEOUT_SECONDS` | `15` | HTTP request timeout in seconds for OSV.dev vulnerability lookups |
| `OSV_BATCH_SIZE` | `100` | Maximum packages per `/v1/querybatch` request to OSV.dev |
| `DATABASE_URL` | `""` | Supabase Postgres connection string (SSL enabled) |
| `DIRECT_URL` | `""` | Optional direct/session Postgres URL used by `npm run migrate` |
| `JWT_SECRET` | `""` | Secret used to sign 7-day Bearer JWTs |
| `IP_HASH_SALT` | `""` | Salt used for SHA-256 hashing of client IPs in `login_events` |
| `FINGERPRINT_SECRET` | `""` | HMAC-SHA256 key used to fingerprint findings (`ruleId + rawSecret`) without storing raw secrets |
| `ADMIN_EMAIL` | `""` | Initial admin email seeded automatically on startup |
| `ADMIN_PASSWORD` | `""` | Initial admin password seeded automatically on startup |

---

## API Endpoints

All JSON responses follow `{ success: true, data }` or `{ success: false, message }`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check (`{ status: "ok" }`) |
| `GET` | `/api/rules` | List active detection rules and metadata |
| `POST` | `/api/scan/upload` | Upload multipart `.zip` (`file` field) and scan in memory |
| `POST` | `/api/scan/text` | Scan `{ content, filename? }` up to 500 KB |
| `POST` | `/api/scan/github` | Fetch and scan GitHub repo `{ repoUrl, scanHistory? }` (supports optional commit history scan) |
| `GET` | `/api/scan/:scanId` | Retrieve a cached scan report (404 after TTL) |
| `GET` | `/api/scan/:scanId/report.json` | Download scan report as JSON |
| `GET` | `/api/scan/:scanId/report.md` | Download scan report as Markdown |
| `GET` | `/api/scan/:scanId/report.csv` | Download formula-safe scan report as CSV |
| `POST` | `/api/auth/signup` | Register user (`name`, `email`, `password` >= 8 chars), returns Bearer JWT |
| `POST` | `/api/auth/login` | Authenticate user, log hashed-IP event, returns Bearer JWT |
| `GET` | `/api/auth/me` | Return authenticated user profile (`Authorization: Bearer <token>`) |
| `POST` | `/api/auth/logout` | Stateless logout confirmation |
| `GET` | `/api/admin/stats` | Admin-only user/login totals and 14-day daily login counts |
| `GET` | `/api/admin/users` | Admin-only paginated & searchable user list (excludes password hashes) |
| `GET` | `/api/history` | Authenticated user's scan history summaries (own rows only) |
| `GET` | `/api/history/:scanId` | Scan summary, masked finding metadata, and dismissals (own rows only) |
| `GET` | `/api/dismissals` | List authenticated user's false-positive / accepted-risk dismissals |
| `POST` | `/api/dismissals` | Dismiss a finding as `false_positive` or `accepted_risk` scoped to project |
| `DELETE` | `/api/dismissals/:id` | Restore a previously dismissed finding (own rows only) |
| `GET` | `/api/admin/logins` | Admin-only latest 50 login events with user details |

---

## Detection Rules

| Rule ID | Name | Severity | Category |
|---|---|---|---|
| `aws-access-key-id` | AWS Access Key ID | CRITICAL | Cloud Provider |
| `aws-secret-access-key` | AWS Secret Access Key | CRITICAL | Cloud Provider |
| `github-token` | GitHub Token | CRITICAL | Source Control |
| `anthropic-api-key` | Anthropic API Key | CRITICAL | AI & ML |
| `openai-api-key` | OpenAI API Key | CRITICAL | AI & ML |
| `stripe-secret-key` | Stripe Secret Key (`live` = CRITICAL, `test` = MEDIUM) | CRITICAL / MEDIUM | Payments |
| `firebase-service-account` | Firebase Service Account JSON | CRITICAL | Cloud Provider |
| `private-key-block` | Private Key Block | CRITICAL | Cryptographic Key |
| `database-url` | Database URL with Credentials | CRITICAL | Database |
| `google-api-key` | Google / Firebase API Key | HIGH | Cloud Provider |
| `slack-webhook` | Slack Webhook URL | HIGH | Messaging |
| `slack-token` | Slack Token | HIGH | Messaging |
| `discord-webhook` | Discord Webhook URL | HIGH | Messaging |
| `twilio-api-key` | Twilio API Key | HIGH | Messaging |
| `sendgrid-api-key` | SendGrid API Key | HIGH | Messaging |
| `supabase-jwt-secret` | Supabase Service Role / JWT Secret | HIGH | Database |
| `basic-auth-url` | Basic Auth Credentials in URL | HIGH | Authentication |
| `committed-env-file` | Committed `.env` File | HIGH | Configuration |
| `jwt-token` | JSON Web Token (JWT) | MEDIUM | Authentication |
| `generic-secret-assignment` | Generic Secret / Password Assignment | MEDIUM | Credentials |
| `high-entropy-string` | High-Entropy String | LOW / MEDIUM | Entropy |

---

## Security Measures

- **No Scan Code Storage:** Uploaded archives and pasted snippets are processed purely in RAM via Multer `memoryStorage` and discarded immediately after scanning. Only user account metadata (name, email, bcrypt cost-12 password hash, login timestamps, and salted SHA-256 IP hashes) is stored in Postgres.
- **Secret Masking:** Raw matched secrets are masked (keeping at most the first 4 and last 4 characters, or masking only the password in database/basic-auth URLs) before any finding is stored or returned. Request bodies are never logged.
- **Zip-Slip Protection:** Archive entries containing `..` segments or absolute paths are rejected with HTTP `400`.
- **Zip-Bomb Protection:** Enforces limits on total extracted size (`MAX_EXTRACTED_MB`), file count (`MAX_FILES`), and per-entry compression ratios (`> 100:1` rejected with HTTP `413`).
- **SSRF Protection:** GitHub repo URLs are strictly validated to `https://github.com/{owner}/{repo}`, and API redirects are restricted exclusively to `https://codeload.github.com` with streaming byte caps and a 30s timeout.
- **Rate Limiting & Headers:** Scan endpoints are rate-limited to 20 requests per 10 minutes per IP, with `helmet` security headers, strict CORS origin, `zod` input validation, and a 60s scan timeout guard.

---

## Known Limitations

- Git history scanning is capped by `MAX_HISTORY_COMMITS` (default 500), `MAX_HISTORY_DIFF_MB` (default 50 MB), and `HISTORY_TIMEOUT_SECONDS` (default 90s); oversized histories return partial results with `historyTruncated: true`.
- Private repository history scanning requires `GITHUB_TOKEN` configured on the server (GitHub OAuth per-user login is planned for future scope).
- Non-standard or custom proprietary token formats without sensitive variable naming or sufficient entropy may not be flagged.
- Scan results reside in server RAM and expire after 30 minutes (or on server restart).

---

## Future Scope

- GitHub OAuth integration for scanning private repositories.
- Standalone CLI & pre-commit hook (`npx leaklens scan`).
- Official GitHub Action for automated pull-request secret checks.
- Optional persistent database for team scan history and trend analytics.
- Slack / Discord webhook alerts for CI/CD leak notifications.
