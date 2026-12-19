'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  githubRequest,
  isRetryableGithubStatus,
  MAX_GITHUB_ATTEMPTS,
} = require('../scripts/node/sync-production-health-issue.js');

test('isRetryableGithubStatus flags transient GitHub API failures', () => {
  assert.equal(isRetryableGithubStatus(503), true);
  assert.equal(isRetryableGithubStatus(429), true);
  assert.equal(isRetryableGithubStatus(404), false);
  assert.equal(isRetryableGithubStatus(401), false);
});

test('githubRequest succeeds after a transient HTTP 503', async () => {
  const originalToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = 'test-token';
  let calls = 0;
  try {
    const response = await githubRequest(
      '/repos/example/repo/issues',
      {},
      {
        maxAttempts: MAX_GITHUB_ATTEMPTS,
        fetchImpl: async () => {
          calls += 1;
          if (calls === 1) {
            return { ok: false, status: 503 };
          }
          return { ok: true, status: 200, json: async () => [] };
        },
      }
    );
    assert.equal(calls, 2);
    assert.equal(response.ok, true);
    assert.equal(response.status, 200);
  } finally {
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }
});
