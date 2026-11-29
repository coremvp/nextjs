import { expect, test } from 'bun:test';

test('Worker database access fails closed without a binding', async () => {
  const result = Bun.spawnSync(['bun', '--no-env-file', 'test', 'scripts/cloudflare-database.fixture.test.ts'], { stdout: 'pipe', stderr: 'pipe' });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
