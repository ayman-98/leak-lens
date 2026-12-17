import jwt from 'jsonwebtoken';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { app } from '../src/index.js';
import {
  parseGitHubCloneUrl,
  scanLocalGitRepoHistory,
} from '../src/sources/gitHistory.js';

const execFileAsync = promisify(execFile);

async function runGit(cwd, args) {
  return execFileAsync('git', args, {
    cwd,
    shell: false,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test Runner',
      GIT_AUTHOR_EMAIL: 'runner@example.local',
      GIT_COMMITTER_NAME: 'Test Runner',
      GIT_COMMITTER_EMAIL: 'runner@example.local',
    },
  });
}

describe('Git History Scanning', () => {
  const createdTempDirs = [];

  afterEach(async () => {
    while (createdTempDirs.length > 0) {
      const dir = createdTempDirs.pop();
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  });

  it('detects deleted history-only secrets, deduplicates occurrences, preserves severity, and masks raw values', async () => {
    const repoDir = await fs.mkdtemp(path.join(os.tmpdir(), 'leaklens-test-repo-'));
    createdTempDirs.push(repoDir);

    const fakeAws = 'AKIA' + 'IOSFODNN7EXAMPLE';
    const fakeStripe = 'sk_' + 'live_' + 'TestHistoryKey1234567890abcdef';
    const currentAws = 'AKIA' + 'FAKE555566667777';

    await runGit(repoDir, ['init']);

    // Commit 1: add fake AWS + Stripe secrets
    await fs.writeFile(
      path.join(repoDir, 'secrets.js'),
      `const aws = "${fakeAws}";\nconst stripe = "${fakeStripe}";\n`,
      'utf8'
    );
    await runGit(repoDir, ['add', '.']);
    await runGit(repoDir, ['commit', '-m', 'Add initial config']);

    // Commit 2: duplicate the same fakeAws in another file so occurrences > 1
    await fs.writeFile(
      path.join(repoDir, 'backup.js'),
      `const backupAws = "${fakeAws}";\n`,
      'utf8'
    );
    await runGit(repoDir, ['add', '.']);
    await runGit(repoDir, ['commit', '-m', 'Duplicate key in backup']);

    // Commit 3: delete secrets.js and backup.js, add a current secret in active.js
    await fs.rm(path.join(repoDir, 'secrets.js'));
    await fs.rm(path.join(repoDir, 'backup.js'));
    await fs.writeFile(
      path.join(repoDir, 'active.js'),
      `const activeKey = "${currentAws}";\n`,
      'utf8'
    );
    await runGit(repoDir, ['add', '-A']);
    await runGit(repoDir, ['commit', '-m', 'Remove old secrets and add active config']);

    const hooksBefore = new Set(
      (await fs.readdir(os.tmpdir())).filter((d) => d.startsWith('leaklens-hooks-'))
    );

    const result = await scanLocalGitRepoHistory(repoDir);

    // Ensure temporary hooks directory created during scan was deleted
    const hooksAfter = (await fs.readdir(os.tmpdir())).filter((d) =>
      d.startsWith('leaklens-hooks-')
    );
    for (const dir of hooksAfter) {
      expect(hooksBefore.has(dir)).toBe(true);
    }

    expect(result.scanHistory).toBe(true);
    expect(result.commitsScanned).toBe(3);
    expect(result.historyTruncated).toBe(false);

    // Raw secrets must never appear in the output
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(fakeAws);
    expect(serialized).not.toContain(fakeStripe);
    expect(serialized).not.toContain(currentAws);

    // Expect 3 deduplicated findings: fakeAws (history-only, 2 occurrences), fakeStripe (history-only), currentAws (current)
    expect(result.findings).toHaveLength(3);

    const deletedAws = result.findings.find(
      (f) => f.ruleId === 'aws-access-key-id' && f.status === 'history-only'
    );
    expect(deletedAws).toBeDefined();
    expect(deletedAws.severity).toBe('CRITICAL');
    expect(deletedAws.occurrences).toBe(2);
    expect(deletedAws.firstSeenCommit?.hash).toBeTruthy();
    expect(deletedAws.lastSeenCommit?.hash).toBeTruthy();
    expect(deletedAws.firstSeenCommit.hash).not.toBe(deletedAws.lastSeenCommit.hash);
    expect(deletedAws.exampleCommits).toHaveLength(2);
    expect(deletedAws.maskedSecret).toBe('AKIA************MPLE');
    expect(deletedAws.remediation.isHistoryOnly).toBe(true);
    expect(deletedAws.remediation.historyCommands.filterRepo).toContain('git filter-repo');
    expect(deletedAws.remediation.historyCommands.bfg).toContain('bfg');

    const deletedStripe = result.findings.find(
      (f) => f.ruleId === 'stripe-secret-key' && f.status === 'history-only'
    );
    expect(deletedStripe).toBeDefined();
    expect(deletedStripe.severity).toBe('CRITICAL');

    const activeFinding = result.findings.find((f) => f.status === 'current');
    expect(activeFinding).toBeDefined();
    expect(activeFinding.file).toBe('active.js');
    expect(activeFinding.severity).toBe('CRITICAL');
  });

  it('truncates cleanly and sets historyTruncated: true when commit or diff limits are hit', async () => {
    const repoDir = await fs.mkdtemp(path.join(os.tmpdir(), 'leaklens-trunc-repo-'));
    createdTempDirs.push(repoDir);

    await runGit(repoDir, ['init']);
    for (let i = 1; i <= 4; i += 1) {
      await fs.writeFile(
        path.join(repoDir, `file-${i}.js`),
        `const val${i} = "plain_${i}";\n`,
        'utf8'
      );
      await runGit(repoDir, ['add', '.']);
      await runGit(repoDir, ['commit', '-m', `Commit ${i}`]);
    }

    const byCommitLimit = await scanLocalGitRepoHistory(repoDir, { maxCommits: 2 });
    expect(byCommitLimit.historyTruncated).toBe(true);
    expect(byCommitLimit.commitsScanned).toBe(2);
    expect(byCommitLimit.historyWarning).toMatch(/commit limit/i);

    const byDiffLimit = await scanLocalGitRepoHistory(repoDir, {
      maxCommits: 50,
      maxDiffBytes: 100,
    });
    expect(byDiffLimit.historyTruncated).toBe(true);
    expect(byDiffLimit.historyWarning).toMatch(/diff exceeded/i);
  });

  it('validates GitHub clone URLs strictly and rejects unsafe inputs', () => {
    expect(parseGitHubCloneUrl('https://github.com/octocat/Hello-World')).toMatchObject({
      owner: 'octocat',
      repo: 'Hello-World',
      cloneUrl: 'https://github.com/octocat/Hello-World.git',
    });
    expect(parseGitHubCloneUrl('https://github.com/octocat/Hello-World.git')).toMatchObject({
      owner: 'octocat',
      repo: 'Hello-World',
    });

    const invalidUrls = [
      'https://evil.com/octocat/Hello-World',
      'https://gitlab.com/octocat/Hello-World',
      'https://github.com/octocat/Hello-World/tree/main',
      'https://github.com/octocat/Hello-World/extra/path',
      'https://github.com/octocat/Hello-World?token=abc',
      'https://github.com/octocat/Hello-World --upload-pack=id',
      'https://github.com/octocat/repo;rm -rf /',
      'https://github.com/octocat/repo|cat',
      'https://github.com/octocat/repo&whoami',
      'https://github.com/octocat/$(id)',
      'file:///etc/passwd',
      'ssh://git@github.com/octocat/Hello-World.git',
      'http://github.com/octocat/Hello-World',
    ];

    for (const url of invalidUrls) {
      expect(() => parseGitHubCloneUrl(url)).toThrow();
    }
  });

  it('rejects invalid GitHub URLs on POST /api/scan/github with scanHistory: true', async () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'vitest-' + 'git-history-secret';
    try {
      const token = jwt.sign(
        { sub: 'git-test-user', role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );
      const res = await request(app)
        .post('/api/scan/github')
        .set('Authorization', `Bearer ${token}`)
        .send({
          repoUrl: 'https://github.com/octocat/Hello-World;whoami',
          scanHistory: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    } finally {
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });
});
