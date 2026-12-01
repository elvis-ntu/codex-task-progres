import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const modes = new Set(['eco', 'balanced', 'detailed']);
const codexHome = process.env.CODEX_HOME || path.join(homedir(), '.codex');
const settingsName = 'task-progress-mode.json';

export function isProgressMode(mode) {
  return modes.has(mode);
}

export function readProgressMode(home = codexHome) {
  try {
    const mode = JSON.parse(readFileSync(path.join(home, settingsName), 'utf8'))?.mode;
    if (isProgressMode(mode)) return mode;
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  return 'balanced';
}

export function writeProgressMode(mode) {
  if (!isProgressMode(mode)) throw new TypeError('Invalid progress mode');
  const settings = path.join(codexHome, settingsName);
  const temporary = `${settings}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify({ mode })}\n`, { flag: 'wx', mode: 0o600 });
    renameSync(temporary, settings);
  } finally {
    rmSync(temporary, { force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , flag, home] = process.argv;
  if (process.argv.length === 2 || (process.argv.length === 4 && flag === '--codex-home' && path.isAbsolute(home))) {
    console.log(readProgressMode(home));
  } else {
    console.error('Usage: node progress-mode.mjs [--codex-home <absolute-path>]');
    process.exitCode = 1;
  }
}
