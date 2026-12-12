import { spawn } from 'node:child_process';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const backendDir = new URL('..', import.meta.url);
const children = new Set();

function startApi(port) {
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: backendDir,
    env: { ...process.env, PORT: String(port) },
    stdio: 'inherit',
  });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}

async function waitForHealth(child, port, label) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`${label} API exited before becoming healthy`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (response.ok) {
        const body = await response.json();
        if (body.status === 'ok' && body.database === 'connected') return;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${label} API did not become healthy within 30 seconds`);
}

async function verifySchema(label) {
  const migrations = await pool.query('SELECT version FROM chefox.schema_migrations ORDER BY version');
  const plans = await pool.query('SELECT slug FROM chefox.plans ORDER BY slug');
  if (migrations.rows.length !== 1 || migrations.rows[0].version !== '001_chefox_core') {
    throw new Error(`${label}: migration ledger is missing or contains unexpected versions`);
  }
  if (plans.rows.length !== 3) throw new Error(`${label}: expected exactly three seeded plans`);
}

async function stopApi(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolve, reject) => {
    child.once('exit', resolve);
    child.once('error', reject);
    child.kill('SIGTERM');
  });
  children.delete(child);
}

try {
  // Start two API instances together to exercise the PostgreSQL advisory lock.
  const first = startApi(3001);
  const second = startApi(3002);
  await Promise.all([
    waitForHealth(first, 3001, 'first'),
    waitForHealth(second, 3002, 'second'),
  ]);
  await verifySchema('concurrent startup');
  await Promise.all([stopApi(first), stopApi(second)]);

  // Restart after the first migration has been recorded; it must not reapply it.
  const restarted = startApi(3001);
  await waitForHealth(restarted, 3001, 'restarted');
  await verifySchema('restart');
  await stopApi(restarted);
  console.log('PostgreSQL migration concurrency and restart tests passed');
} finally {
  await Promise.all([...children].map((child) => stopApi(child)));
  await pool.end();
}
