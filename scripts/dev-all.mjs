#!/usr/bin/env bun
import { spawn } from 'node:child_process';

const bunBin = process.execPath;

const api = spawn(bunBin, ['--watch', 'server/index.ts'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: process.env.PORT ?? '3010' },
});

const web = spawn(bunBin, ['run', 'dev:web'], {
  stdio: 'inherit',
  env: { ...process.env },
});

function shutdown(signal) {
  if (!api.killed) api.kill(signal);
  if (!web.killed) web.kill(signal);
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
  process.exit(0);
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
  process.exit(0);
});

api.on('exit', (code) => {
  if (code && code !== 0) {
    shutdown('SIGTERM');
    process.exit(code);
  }
});

web.on('exit', (code) => {
  if (code && code !== 0) {
    shutdown('SIGTERM');
    process.exit(code);
  }
});
