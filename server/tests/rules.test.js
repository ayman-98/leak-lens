import { describe, expect, it } from 'vitest';
import { scanText } from '../src/scanner/scanner.js';

describe('Detection Rules', () => {
  const cases = [
    {
      ruleId: 'aws-access-key-id',
      positive: 'const id = "' + 'AKIA' + 'FAKE1234567890AB";',
      nearMiss: 'const id = "' + 'AKIA' + '12345";',
    },
    {
      ruleId: 'aws-secret-access-key',
      positive:
        'const aws_secret_access_key = "' +
        'FakeAwsSecretKey9988' +
        '7766554433221100ABCD";',
      nearMiss: 'const aws_secret_access_key = "tooshort";',
    },
    {
      ruleId: 'github-token',
      positive: 'const gh = "' + 'ghp_' + 'LeakLensFakeToken9876543210abcdefghijkl";',
      nearMiss: 'const gh = "' + 'ghp_' + 'short123";',
    },
    {
      ruleId: 'stripe-secret-key',
      positive:
        'const stripeKey = "' +
        'sk_' +
        'live_' +
        'FakeStripeKeyForTest1234567890abcd";',
      nearMiss:
        'const stripeKey = "' +
        'pk_' +
        'live_' +
        'FakeStripePublishable1234567890abcd";',
    },
    {
      ruleId: 'google-api-key',
      positive:
        'const key = "' + 'AIza' + 'SyFakeKey9876543210AbCdEfGhIjKlMnOp";',
      nearMiss: 'const key = "' + 'AIza' + 'TooShort123";',
    },
    {
      ruleId: 'firebase-service-account',
      positive:
        '{\n  "type": "service_account",\n  "project_id": "demo",\n  "private_key": "' +
        '-----BEGIN ' +
        'PRIVATE KEY-----\\nMIIFakeKeyData\\n' +
        '-----END ' +
        'PRIVATE KEY-----\\n"\n}',
      nearMiss: '{\n  "type": "authorized_user",\n  "project_id": "demo"\n}',
    },
    {
      ruleId: 'private-key-block',
      positive:
        '-----BEGIN ' +
        'RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA0FakeKey\n' +
        '-----END ' +
        'RSA PRIVATE KEY-----',
      nearMiss:
        '-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEF\n-----END PUBLIC KEY-----',
    },
    {
      ruleId: 'slack-token',
      positive:
        'const slack = "' +
        'xoxb-' +
        '123456789012-' +
        '123456789012-FakeSlackToken123";',
      nearMiss: 'const slack = "' + 'xoxb-' + '123";',
    },
    {
      ruleId: 'slack-webhook',
      positive:
        'const hook = "https://hooks.slack.com/' +
        'services/' +
        'T00000000/B00000000/FakeHookToken999";',
      nearMiss:
        'const hook = "https://hooks.slack.com/' + 'services/invalid";',
    },
    {
      ruleId: 'discord-webhook',
      positive:
        'const hook = "https://discord.com/' +
        'api/webhooks/' +
        '123456789012345678/FakeDiscordToken_abc";',
      nearMiss: 'const hook = "https://discord.com/channels/12345/67890";',
    },
    {
      ruleId: 'openai-api-key',
      positive:
        'const key = "' +
        'sk-' +
        'proj-' +
        'FakeOpenAiKeyForTestingPurposes1234567890";',
      nearMiss: 'const key = "sk-tooshort";',
    },
    {
      ruleId: 'anthropic-api-key',
      positive:
        'const key = "' +
        'sk-' +
        'ant-' +
        'FakeAnthropicKeyForTesting1234567890abcd";',
      nearMiss: 'const key = "ant-not-a-key-12345";',
    },
    {
      ruleId: 'twilio-api-key',
      positive:
        'const sid = "' + 'SK' + '0123456789abcdef' + '0123456789abcdef";',
      nearMiss: 'const sid = "' + 'SK' + '0123456789abcdef";',
    },
    {
      ruleId: 'sendgrid-api-key',
      positive:
        'const sg = "' +
        'SG.' +
        'abcdefghijklmnopqrstuv.' +
        '0123456789abcdefghijklmnopqrstuvwxyzABCDEFG";',
      nearMiss: 'const sg = "SG.short.key";',
    },
    {
      ruleId: 'jwt-token',
      positive:
        'const jwt = "' +
        'eyJhbGciOiJIUzI1NiJ9.' +
        'eyJzdWIiOiIxMjM0NTY3ODkwIn0.' +
        'FakeSignatureValue123456";',
      nearMiss: 'const jwt = "eyJhbGciOiJIUzI1NiJ9.short";',
    },
    {
      ruleId: 'database-url',
      positive:
        'const db = "' +
        'postgres://' +
        'admin:FakeDbPass9876!@db.internal:5432/prod";',
      nearMiss: 'const db = "postgres://localhost:5432/prod";',
    },
    {
      ruleId: 'supabase-jwt-secret',
      positive:
        'SUPABASE_SERVICE_ROLE_KEY="' +
        'FakeSupabaseServiceRole' +
        'Secret987654321"',
      nearMiss: 'SUPABASE_URL="https://demo.supabase.co"',
    },
    {
      ruleId: 'generic-secret-assignment',
      positive: 'const db_password = "' + 'MyHardcoded' + 'Password99";',
      nearMiss: 'const db_password = "abc";',
    },
    {
      ruleId: 'basic-auth-url',
      positive:
        'const url = "' +
        'https://' +
        'deploy:FakeBasicPass123@ci.internal.local/repo";',
      nearMiss: 'const url = "https://ci.internal.local/repo";',
    },
  ];

  it.each(cases)(
    'matches $ruleId on positive input and skips near-miss',
    ({ ruleId, positive, nearMiss }) => {
      const positiveFindings = scanText(positive, 'app.js');
      expect(positiveFindings.some((f) => f.ruleId === ruleId)).toBe(true);

      const nearMissFindings = scanText(nearMiss, 'app.js');
      expect(nearMissFindings.some((f) => f.ruleId === ruleId)).toBe(false);
    }
  );

  it('flags committed .env files but not .env.example', () => {
    const envFindings = scanText('PORT=3000\n', '.env');
    expect(envFindings.some((f) => f.ruleId === 'committed-env-file')).toBe(true);

    const envProdFindings = scanText('PORT=3000\n', '.env.production');
    expect(envProdFindings.some((f) => f.ruleId === 'committed-env-file')).toBe(true);

    const exampleFindings = scanText('PORT=3000\n', '.env.example');
    expect(exampleFindings.some((f) => f.ruleId === 'committed-env-file')).toBe(false);
  });

  it('assigns CRITICAL to Stripe live keys and MEDIUM to Stripe test keys', () => {
    const live = scanText(
      'const k = "' + 'sk_' + 'live_' + 'FakeStripeLiveKey1234567890abcd";',
      'pay.js'
    );
    const test = scanText(
      'const k = "' + 'sk_' + 'test_' + 'FakeStripeTestKey1234567890abcd";',
      'pay.js'
    );
    expect(live[0].severity).toBe('CRITICAL');
    expect(test[0].severity).toBe('MEDIUM');
  });
});
