import { spawn } from 'node:child_process';
import pg from 'pg';

const baseUrl = `http://127.0.0.1:${process.env.PORT || 3001}`;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

async function waitForHealth(child, label) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`${label} API exited before becoming healthy`);
    try {
      const response = await fetch(`${baseUrl}/health`);
      if (response.ok) return;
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

async function stop(child) {
  if (child.exitCode !== null) return;
  child.kill('SIGTERM');
  await new Promise((resolve, reject) => {
    child.once('exit', resolve);
    child.once('error', reject);
  });
}

let child;
try {
  for (const label of ['first', 'second']) {
    child = spawn(process.execPath, ['src/server.js'], { cwd: new URL('..', import.meta.url), env: process.env, stdio: 'inherit' });
    await waitForHealth(child, label);
    await verifySchema(label);
    await stop(child);
    child = undefined;
  }
  console.log('PostgreSQL migration and restart test passed');
} finally {
  if (child) await stop(child);
  await pool.end();
}
