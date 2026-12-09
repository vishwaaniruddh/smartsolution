import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const sharedDir = path.join(ROOT, 'shared', 'i18n');
const sharedLocalesDir = path.join(sharedDir, 'locales');
const webI18nDir = path.join(ROOT, 'frontend', 'src', 'i18n');
const webLocalesDir = path.join(webI18nDir, 'locales');
const mobileI18nDir = path.join(ROOT, 'mobile', 'src', 'i18n');
const mobileLocalesDir = path.join(mobileI18nDir, 'locales');

const languages = JSON.parse(fs.readFileSync(path.join(sharedDir, 'languages.json'), 'utf8'));

for (const dir of [sharedLocalesDir, webLocalesDir, mobileLocalesDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

fs.copyFileSync(path.join(sharedDir, 'languages.json'), path.join(webI18nDir, 'languages.json'));
fs.copyFileSync(path.join(sharedDir, 'languages.json'), path.join(mobileI18nDir, 'languages.json'));

const enPath = path.join(sharedLocalesDir, 'en.json');
if (!fs.existsSync(enPath)) {
  fs.writeFileSync(enPath, '{}\n', 'utf8');
}
const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'));
const enKeys = Object.keys(enData);

let issues = 0;
for (const lang of languages) {
  const srcFile = path.join(sharedLocalesDir, `${lang.code}.json`);
  if (!fs.existsSync(srcFile)) {
    fs.writeFileSync(srcFile, '{}\n', 'utf8');
  }
  const localeObj = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
  const missing = enKeys.filter((k) => !(k in localeObj) || typeof localeObj[k] !== 'string' || !localeObj[k].trim());
  if (missing.length > 0 && enKeys.length > 0) {
    issues++;
    console.warn(`[sync-i18n] ${lang.code}: missing ${missing.length}/${enKeys.length} keys`);
  } else {
    console.log(`[sync-i18n] ${lang.code}: OK (${Object.keys(localeObj).length} keys)`);
  }
  const serialized = JSON.stringify(localeObj);
  fs.writeFileSync(path.join(webLocalesDir, `${lang.code}.json`), serialized, 'utf8');
  fs.writeFileSync(path.join(mobileLocalesDir, `${lang.code}.json`), serialized, 'utf8');
}

if (issues > 0 && process.argv.includes('--strict')) {
  process.exitCode = 1;
}
