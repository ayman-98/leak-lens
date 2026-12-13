import path from 'node:path';
import { getInnerFilePath } from './ignore.js';

const COMMON_TAIL_STEPS = [
  'Add the file (or .env*) to .gitignore so secrets are never tracked again.',
  'Purge the secret from Git history using git filter-repo or BFG Repo-Cleaner, then force-push.',
  'Audit provider access and billing logs for any unauthorized usage during the exposure window.',
];

const DEFAULT_VAR_BY_KEY = {
  aws: { varName: 'awsAccessKey', envName: 'AWS_ACCESS_KEY_ID' },
  github: { varName: 'githubToken', envName: 'GITHUB_TOKEN' },
  stripe: { varName: 'stripeSecretKey', envName: 'STRIPE_SECRET_KEY' },
  google: { varName: 'googleApiKey', envName: 'GOOGLE_API_KEY' },
  firebase_sa: { varName: 'serviceAccount', envName: 'FIREBASE_SERVICE_ACCOUNT_JSON' },
  private_key: { varName: 'privateKey', envName: 'SIGNING_PRIVATE_KEY' },
  slack: { varName: 'slackWebhookUrl', envName: 'SLACK_WEBHOOK_URL' },
  discord: { varName: 'discordWebhookUrl', envName: 'DISCORD_WEBHOOK_URL' },
  openai: { varName: 'openaiApiKey', envName: 'OPENAI_API_KEY' },
  anthropic: { varName: 'anthropicApiKey', envName: 'ANTHROPIC_API_KEY' },
  twilio: { varName: 'twilioApiKey', envName: 'TWILIO_API_KEY_SID' },
  sendgrid: { varName: 'sendgridApiKey', envName: 'SENDGRID_API_KEY' },
  jwt: { varName: 'serviceToken', envName: 'SERVICE_JWT' },
  database: { varName: 'databaseUrl', envName: 'DATABASE_URL' },
  supabase: { varName: 'supabaseKey', envName: 'SUPABASE_SERVICE_ROLE_KEY' },
  generic: { varName: 'appSecret', envName: 'APP_SECRET' },
  env_file: { varName: 'API_KEY', envName: 'API_KEY' },
  entropy: { varName: 'signingSecret', envName: 'SIGNING_SECRET' },
};

const REMEDIATION_BASES = {
  aws: {
    rotateStep: 'Immediately deactivate and delete the exposed IAM Access Key in the AWS IAM Console.',
    moveStep: 'Generate a new key or migrate to temporary IAM Roles / AWS STS credentials instead of static keys.',
    docsUrl: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_access-keys.html',
  },
  github: {
    rotateStep: 'Revoke the exposed Personal Access Token immediately in GitHub Developer Settings.',
    moveStep: 'Issue a fine-grained PAT with minimal repository scopes and store it in environment variables or CI secrets.',
    docsUrl: 'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens',
  },
  stripe: {
    rotateStep: 'Roll or expire the exposed Stripe secret/restricted key immediately in the Stripe Dashboard.',
    moveStep: 'Load your new Stripe key from server-side environment variables and never bundle it in frontend code.',
    docsUrl: 'https://docs.stripe.com/keys#rolling-keys',
  },
  google: {
    rotateStep: 'Delete or regenerate the compromised API key in the Google Cloud Console Credentials page.',
    moveStep: 'Apply strict HTTP referrer, IP, or API restrictions and inject the key via environment variables.',
    docsUrl: 'https://cloud.google.com/docs/authentication/api-keys',
  },
  firebase_sa: {
    rotateStep: 'Delete the leaked Service Account private key in Google Cloud IAM / Firebase Project Settings immediately.',
    moveStep: 'Download a fresh JSON key outside the repo or use Application Default Credentials (ADC) in production.',
    docsUrl: 'https://cloud.google.com/iam/docs/keys-create-delete',
  },
  private_key: {
    rotateStep: 'Revoke the compromised certificate or SSH/signing key pair and generate a brand new key pair.',
    moveStep: 'Store private keys outside the repository in a secrets manager (Vault, AWS Secrets Manager, or KMS).',
    docsUrl: 'https://docs.github.com/en/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent',
  },
  slack: {
    rotateStep: 'Revoke the Slack OAuth token or regenerate the Incoming Webhook URL in your Slack App settings.',
    moveStep: 'Store the rotated token/webhook in environment variables or a secrets manager.',
    docsUrl: 'https://api.slack.com/authentication/token-types',
  },
  discord: {
    rotateStep: 'Delete the exposed Discord webhook in Server Settings -> Integrations -> Webhooks and create a new one.',
    moveStep: 'Read the webhook URL from an environment variable on your backend.',
    docsUrl: 'https://support.discord.com/hc/en-us/articles/228383668-Intro-to-Webhooks',
  },
  openai: {
    rotateStep: 'Revoke the exposed OpenAI API key immediately in your OpenAI Platform API Keys dashboard.',
    moveStep: 'Create a new scoped key and supply it via server-side environment variables only.',
    docsUrl: 'https://platform.openai.com/api-keys',
  },
  anthropic: {
    rotateStep: 'Disable and delete the exposed Anthropic API key in the Anthropic Console immediately.',
    moveStep: 'Generate a replacement key and load it from environment variables or a secrets vault.',
    docsUrl: 'https://console.anthropic.com/settings/keys',
  },
  twilio: {
    rotateStep: 'Delete the exposed Twilio API Key in the Twilio Console and generate a new key pair.',
    moveStep: 'Inject the rotated Twilio credentials via environment variables.',
    docsUrl: 'https://www.twilio.com/docs/iam/keys/api-key',
  },
  sendgrid: {
    rotateStep: 'Revoke the leaked SendGrid API key in SendGrid Settings -> API Keys immediately.',
    moveStep: 'Generate a least-privilege API key and configure it via environment variables.',
    docsUrl: 'https://www.twilio.com/docs/sendgrid/ui/account-and-settings/api-keys',
  },
  jwt: {
    rotateStep: 'Invalidate or rotate the signing secret/token if this JWT grants active session or service access.',
    moveStep: 'Never hardcode long-lived JWTs in source code; fetch or mint them dynamically from secure storage.',
    docsUrl: 'https://jwt.io/introduction',
  },
  database: {
    rotateStep: 'Rotate the database user password immediately and update all authorized services.',
    moveStep: 'Move connection strings into environment variables or a managed secrets store, and restrict DB network access.',
    docsUrl: 'https://owasp.org/www-community/vulnerabilities/Use_of_hard-coded_password',
  },
  supabase: {
    rotateStep: 'Rotate your Supabase JWT Secret / Service Role key immediately in Supabase Project Settings -> API.',
    moveStep: 'Keep service_role keys strictly on trusted servers via environment variables; never expose them to browsers.',
    docsUrl: 'https://supabase.com/docs/guides/api/api-keys',
  },
  generic: {
    rotateStep: 'Rotate the exposed password, token, or API secret at its issuing provider or server immediately.',
    moveStep: 'Replace hardcoded credentials with environment variables or a dedicated secrets manager.',
    docsUrl: 'https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html',
  },
  env_file: {
    rotateStep: 'Rotate every credential listed inside the committed .env file at its respective provider.',
    moveStep: 'Remove the .env file from Git tracking with git rm --cached .env and commit .env.example instead.',
    docsUrl: 'https://dotenvx.com/docs/env-file',
  },
  entropy: {
    rotateStep: 'Verify whether this high-entropy string is a real credential, key, or salt; if real, rotate it immediately.',
    moveStep: 'Move genuine secrets into environment variables or add a // leaklens:ignore comment if it is non-sensitive data.',
    docsUrl: 'https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html',
  },
};

const BROWSER_EXTENSIONS = new Set(['.html', '.htm', '.vue', '.svelte', '.astro', '.jsx', '.tsx']);
const CLIENT_PATH_RE = /(?:^|\/)(?:client|frontend|public|web|www|pages|components|views|static|assets)(?:\/|$)/i;
const SERVER_PATH_RE = /(?:^|\/)(?:server|backend|api)(?:\/|$)/i;
const BROWSER_CODE_RE = /\b(?:document\.|window\.|localStorage|sessionStorage|alert\(|<script)\b/;

/**
 * Detects the runtime / language environment from file path and line content.
 */
export function detectRuntime(filePath = '', lineText = '') {
  const innerPath = getInnerFilePath(filePath);
  const baseName = path.posix.basename(innerPath).toLowerCase();
  const ext = path.posix.extname(baseName);

  if (baseName.startsWith('.env')) return 'env';
  if (BROWSER_EXTENSIONS.has(ext)) return 'browser';
  if (ext === '.py' || ext === '.pyw') return 'python';
  if (ext === '.go') return 'go';
  if (ext === '.rb') return 'ruby';
  if (ext === '.php') return 'php';
  if (ext === '.sh' || ext === '.bash' || ext === '.zsh') return 'shell';

  if (ext === '.js' || ext === '.mjs' || ext === '.ts') {
    if (
      (CLIENT_PATH_RE.test(innerPath) && !SERVER_PATH_RE.test(innerPath)) ||
      BROWSER_CODE_RE.test(lineText)
    ) {
      return 'browser';
    }
    return 'node';
  }

  return 'node';
}

/**
 * Extracts the real variable/key identifier assigned on the matched line, if any.
 */
export function extractVariableName(lineText = '', rawSecret = '') {
  if (!lineText) return null;
  const rawFirstLine = rawSecret && rawSecret.includes('\n') ? rawSecret.split(/\r?\n/)[0] : rawSecret;
  const secretIdx = rawFirstLine ? lineText.indexOf(rawFirstLine) : -1;
  const prefix = secretIdx > 0 ? lineText.slice(0, secretIdx) : lineText;

  // Match patterns like: const MM_DEFAULT_PASSWORD = ', "apiKey": ", config['SECRET'] = ', export let key = "
  const bracketMatch = prefix.match(/\[['"]([A-Za-z_][A-Za-z0-9_-]*)['"]\]\s*=\s*['"`]?\s*$/);
  if (bracketMatch) return bracketMatch[1];

  const assignMatch = prefix.match(
    /(?:[A-Za-z_][A-Za-z0-9_]*\.)*['"]?([A-Za-z_][A-Za-z0-9_-]*)['"]?\s*[:=]\s*(?:['"`]|Bearer\s+)?\s*$/i
  );
  if (assignMatch) return assignMatch[1];

  return null;
}

/**
 * Converts a variable identifier into an UPPER_SNAKE_CASE environment variable name.
 */
export function toEnvVarName(varName, fallbackEnvName = 'APP_SECRET') {
  if (!varName) return fallbackEnvName;
  if (/^[A-Z0-9_]+$/.test(varName)) return varName;
  const normalized = varName
    .replace(/-/g, '_')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/__+/g, '_')
    .toUpperCase();
  return normalized || fallbackEnvName;
}

function buildCodeFix({ remediationKey, runtime, varName, envName }) {
  if (remediationKey === 'env_file') {
    return {
      before: '# Committed .env file in repository',
      after: '# Remove from Git: git rm --cached .env\n# Add .env to .gitignore and keep placeholders only in .env.example',
      envExample: `${envName}=your_${envName.toLowerCase()}`,
    };
  }

  const placeholderEnv = `${envName}=your_${envName.toLowerCase()}`;

  if (runtime === 'browser') {
    return {
      before: `const ${varName} = "<redacted>";`,
      after: [
        '// process.env does not exist in browsers, and bundled frontend env vars are still visible to users.',
        '// Move credential checks to a backend API and never validate a shared password in the browser:',
        'const res = await fetch("/api/auth/verify", {',
        '  method: "POST",',
        '  headers: { "Content-Type": "application/json" },',
        '  body: JSON.stringify({ credential: userInput }),',
        '});',
        `// On the backend (Node.js): compare against process.env.${envName}`,
      ].join('\n'),
      envExample: `# Backend server .env only (never bundle into frontend code)\n${placeholderEnv}`,
    };
  }

  if (runtime === 'python') {
    return {
      before: `${varName} = "<redacted>"`,
      after: `import os\n${varName} = os.environ["${envName}"]`,
      envExample: placeholderEnv,
    };
  }

  if (runtime === 'go') {
    return {
      before: `${varName} := "<redacted>"`,
      after: `${varName} := os.Getenv("${envName}")`,
      envExample: placeholderEnv,
    };
  }

  if (runtime === 'ruby') {
    return {
      before: `${varName} = "<redacted>"`,
      after: `${varName} = ENV.fetch("${envName}")`,
      envExample: placeholderEnv,
    };
  }

  if (runtime === 'php') {
    return {
      before: `$${varName} = '<redacted>';`,
      after: `$${varName} = getenv('${envName}');`,
      envExample: placeholderEnv,
    };
  }

  if (runtime === 'shell') {
    return {
      before: `${envName}="<redacted>"`,
      after: `# Load from secret manager or exported shell environment:\n: "\${${envName}:?${envName} must be set}"`,
      envExample: placeholderEnv,
    };
  }

  // Default: Node.js / server-side JS/TS / config
  return {
    before: `const ${varName} = "<redacted>";`,
    after: `const ${varName} = process.env.${envName};`,
    envExample: placeholderEnv,
  };
}

/**
 * Generates a tailored remediation object using the real variable name and detected runtime.
 */
export function getRemediation(remediationKey, context = {}) {
  const base = REMEDIATION_BASES[remediationKey] || REMEDIATION_BASES.generic;
  const defaults = DEFAULT_VAR_BY_KEY[remediationKey] || DEFAULT_VAR_BY_KEY.generic;

  const { filePath = '', lineText = '', rawSecret = '' } = context;
  const runtime = detectRuntime(filePath, lineText);
  const detectedVar = extractVariableName(lineText, rawSecret);
  const varName = detectedVar || defaults.varName;
  const envName = detectedVar ? toEnvVarName(detectedVar, defaults.envName) : defaults.envName;

  const browserNote =
    runtime === 'browser'
      ? 'Client-side / HTML code detected: process.env does not exist in the browser, and env vars bundled into frontend code (e.g. VITE_*, REACT_APP_*) are still visible to anyone inspecting the page. Move secret or password checks to a backend endpoint and never validate a shared password in browser code.'
      : null;

  const steps =
    runtime === 'browser' && remediationKey !== 'env_file'
      ? [
          base.rotateStep,
          `Remove "${varName}" from browser code and move the check to a backend endpoint (process.env does not exist in browsers, and bundled frontend env vars remain visible to users).`,
          `Store ${envName} in backend environment variables or a secrets manager, and ${COMMON_TAIL_STEPS[0].charAt(0).toLowerCase()}${COMMON_TAIL_STEPS[0].slice(1)}`,
          COMMON_TAIL_STEPS[1],
          COMMON_TAIL_STEPS[2],
        ]
      : [base.rotateStep, base.moveStep, ...COMMON_TAIL_STEPS];

  return {
    runtime,
    variableName: varName,
    envVarName: envName,
    browserNote,
    steps,
    docsUrl: base.docsUrl,
    codeFix: buildCodeFix({ remediationKey, runtime, varName, envName }),
  };
}
