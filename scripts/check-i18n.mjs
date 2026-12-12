// Fails when a translation key exists in one language and is missing in the other
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = 'public/i18n';
const scopes = ['', ...readdirSync(root).filter((name) => statSync(join(root, name)).isDirectory())];

const keys = (node, prefix = '') =>
  Object.entries(node).flatMap(([key, value]) =>
    value !== null && typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

const load = (file) => (existsSync(file) ? keys(JSON.parse(readFileSync(file, 'utf8'))) : []);

const problems = scopes.flatMap((scope) => {
  const es = load(join(root, scope, 'es.json'));
  const en = load(join(root, scope, 'en.json'));
  const missing = (from, to, lang) => from.filter((key) => !to.includes(key)).map((key) => `${scope || '(root)'}: "${key}" missing in ${lang}`);
  return [...missing(es, en, 'en'), ...missing(en, es, 'es')];
});

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`i18n keys match in ${scopes.length} scopes`);
