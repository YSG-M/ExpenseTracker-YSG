// Finds Chinese string literals in source files (comments skipped), for the translation tests.
import fs from 'node:fs';
import path from 'node:path';

const HAN = /[\u4e00-\u9fff]/;
const LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

/** Blanks comments so their text is not mistaken for strings. @param {string} src */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (m, a) => a + ' '.repeat(m.length - a.length));
}

/**
 * Chinese literals under the given folders: { file, line, template, value }.
 * value is the string itself for quoted literals, the raw text for templates.
 * @param {string[]} dirs
 */
export function chineseLiterals(dirs) {
  const out = [];
  for (const file of dirs.flatMap(walk).filter((f) => f.endsWith('.js'))) {
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const m of code.matchAll(LITERAL)) {
      if (!HAN.test(m[0])) continue;
      const template = m[0][0] === '`' && m[0].includes('${');
      out.push({
        file: file.replace(/\\/g, '/'),
        line: code.slice(0, m.index).split('\n').length,
        template,
        value: template ? m[0] : Function(`return ${m[0]}`)(),
      });
    }
  }
  return out;
}
