// Menjalankan Next.js dengan port otomatis.
// Jika port awal (default 3001) sedang dipakai, port berikutnya yang kosong
// akan dipakai. Contoh: 3001 dipakai -> 3002 -> 3003 -> ...
//
// Pemakaian:
//   node scripts/dev.mjs dev 3001
//   node scripts/dev.mjs start 3001
// Port awal juga bisa dioverride lewat env PORT.

import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';

const HOST = '0.0.0.0';
const MAX_ATTEMPTS = 50;

const mode = process.argv[2] === 'start' ? 'start' : 'dev';
const requestedPort = Number(process.env.PORT ?? process.argv[3] ?? 3001);

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });

    server.listen({ port, host: HOST });
  });
}

async function findFreePort(startPort) {
  for (let port = startPort; port < startPort + MAX_ATTEMPTS; port += 1) {
    if (await isPortFree(port)) return port;
  }

  throw new Error(
    `Tidak menemukan port kosong di rentang ${startPort}-${startPort + MAX_ATTEMPTS - 1}.`,
  );
}

const port = await findFreePort(requestedPort);

if (port !== requestedPort) {
  console.log(`Port ${requestedPort} sudah dipakai, beralih otomatis ke port ${port}.`);
}

console.log(`Menjalankan Next.js (${mode}) di http://localhost:${port}`);

const nextBin = path.resolve(
  import.meta.dirname,
  '..',
  'node_modules',
  'next',
  'dist',
  'bin',
  'next',
);

const child = spawn(process.execPath, [nextBin, mode, '-p', String(port)], {
  stdio: 'inherit',
  env: process.env,
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});
