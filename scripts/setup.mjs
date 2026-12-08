// Creates .dev.vars from .dev.vars.example and fills SESSION_SECRET with a random value.
// Never overwrites an existing .dev.vars. Prints which values are still empty (names only).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const target = new URL('../.dev.vars', import.meta.url);
const example = new URL('../.dev.vars.example', import.meta.url);

if (!existsSync(target)) {
  const text = readFileSync(example, 'utf8').replace(
    /^SESSION_SECRET=$/m,
    `SESSION_SECRET=${randomBytes(32).toString('base64url')}`,
  );
  writeFileSync(target, text);
  console.log('Created .dev.vars with a random SESSION_SECRET.');
} else {
  console.log('.dev.vars already exists; left unchanged.');
}

const empty = readFileSync(target, 'utf8')
  .split(/\r?\n/)
  .filter((line) => /^[A-Z_]+=\s*$/.test(line))
  .map((line) => line.split('=')[0]);
console.log(
  empty.length ? `Still empty (open .dev.vars and fill in): ${empty.join(', ')}` : 'All values are set.',
);
