import { readFileSync } from 'node:fs';

// Packaging must reject mixed releases rather than relabeling an old component.
export function assertProductVersions(root = new URL('../', import.meta.url)) {
  const read = path => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
  const expected = read('package.json').version;
  if (typeof expected !== 'string' || !/^\d+\.\d+\.\d+$/.test(expected)) {
    throw new Error('Invalid Task Progress product version');
  }
  const lock = read('package-lock.json');
  const versions = {
    'package-lock.json': lock.version,
    'package-lock.json root package': lock.packages?.['']?.version,
    'web-extension/manifest.json': read('web-extension/manifest.json').version,
    'plugins/task-progress/plugin.json': read('plugins/task-progress/plugin.json').version,
  };
  for (const [path, actual] of Object.entries(versions)) {
    if (actual !== expected) throw new Error(`${path}: expected ${expected}, got ${actual ?? 'missing'}`);
  }
  return expected;
}
