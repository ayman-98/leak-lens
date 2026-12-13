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

Copy `server/.env.example` to `server/.env` (already pre-configured for local development) and verify `client/.env`:

```env
# client/.env
VITE_API_URL=http://localhost:5050/api
```

### 3. Run Both Servers

```bash
npm run dev
```

- **Backend API:** `http://localhost:5050`
- **Frontend App:** `http://localhost:5173`

### 4. Run Tests & Production Build

```bash
npm test --prefix server
npm run build --prefix client
```

---

## Environment Variables (`server/.env`)

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5050` | Express server port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |
| `MAX_UPLOAD_MB` | `20` | Maximum ZIP upload / GitHub zipball size (MB) |
| `MAX_EXTRACTED_MB` | `100` | Maximum total uncompressed archive size (MB) |
| `MAX_FILES` | `5000` | Maximum number of archive entries |
| `MAX_FILE_SIZE_KB` | `1024` | Maximum single text file size scanned (KB) |
| `SCAN_TTL_MINUTES` | `30` | In-memory scan report retention TTL (minutes) |
| `GITHUB_TOKEN` | `""` | Optional GitHub PAT to increase GitHub API rate limits |

---

## API Endpoints

All JSON responses follow `{ success: true, data }` or `{ success: false, message }`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Health check (`{ status: "ok" }`) |
| `GET` | `/api/rules` | List active detection rules and metadata |
| `POST` | `/api/scan/upload` | Upload multipart `.zip` (`file` field) and scan in memory |
| `POST` | `/api/scan/text` | Scan `{ content, filename? }` up to 500 KB |
| `POST` | `/api/scan/github` | Fetch and scan public GitHub repo `{ repoUrl }` |
| `GET` | `/api/scan/:scanId` | Retrieve a cached scan report (404 after TTL) |
| `GET` | `/api/scan/:scanId/report.json` | Download scan report as JSON |
| `GET` | `/api/scan/:scanId/report.md` | Download scan report as Markdown |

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

- **No Permanent Storage:** Uploaded archives and pasted snippets are processed purely in RAM via Multer `memoryStorage` and discarded immediately after scanning.
- **Secret Masking:** Raw matched secrets are masked (keeping at most the first 4 and last 4 characters, or masking only the password in database/basic-auth URLs) before any finding is stored or returned. Request bodies are never logged.
- **Zip-Slip Protection:** Archive entries containing `..` segments or absolute paths are rejected with HTTP `400`.
- **Zip-Bomb Protection:** Enforces limits on total extracted size (`MAX_EXTRACTED_MB`), file count (`MAX_FILES`), and per-entry compression ratios (`> 100:1` rejected with HTTP `413`).
- **SSRF Protection:** GitHub repo URLs are strictly validated to `https://github.com/{owner}/{repo}`, and API redirects are restricted exclusively to `https://codeload.github.com` with streaming byte caps and a 30s timeout.
- **Rate Limiting & Headers:** Scan endpoints are rate-limited to 20 requests per 10 minutes per IP, with `helmet` security headers, strict CORS origin, `zod` input validation, and a 60s scan timeout guard.

---

## Known Limitations

- Scans current file snapshots only (does not traverse full Git commit history).
- Public GitHub repositories only (private repositories require authentication, planned for future scope).
- Non-standard or custom proprietary token formats without sensitive variable naming or sufficient entropy may not be flagged.
- Scan results reside in server RAM and expire after 30 minutes (or on server restart).

---

## Future Scope

- GitHub OAuth integration for scanning private repositories.
- Standalone CLI & pre-commit hook (`npx leaklens scan`).
- Official GitHub Action for automated pull-request secret checks.
- Optional persistent database for team scan history and trend analytics.
- Slack / Discord webhook alerts for CI/CD leak notifications.
