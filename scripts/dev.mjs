// Local run: apply DB migrations, then start `wrangler dev` on 127.0.0.1.
// The daily cron can be fired by hand: curl "http://127.0.0.1:8788/__scheduled?cron=30+16+*+*+*"
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const PORT = process.env.PORT || '8788'; // 8787 is the Reminder app's local port
const shell = process.platform === 'win32';

if (!existsSync(new URL('../.dev.vars', import.meta.url))) {
  console.error('No .dev.vars yet. Run: npm run setup, then fill in APP_PASSWORD.');
  process.exit(1);
}

const mig = spawnSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'ledger', '--local'], {
  stdio: 'inherit',
  shell,
});
if (mig.status !== 0) process.exit(mig.status ?? 1);

const dev = spawn('npx', ['wrangler', 'dev', '--test-scheduled', '--ip', '127.0.0.1', '--port', PORT], {
  stdio: 'inherit',
  shell,
});
const stop = () => {
  dev.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
dev.on('exit', (code) => process.exit(code ?? 0));
