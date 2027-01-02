import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const mode = (process.argv[2] || 'patch').toLowerCase();

const versionFile = path.join(root, 'version.json');
const pkgFile = path.join(root, 'package.json');
const htmlFile = path.join(root, 'index.html');

const versionData = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
const current = String(versionData.version || '1.0.0').trim().replace(/^v/i, '');

function nextVersion(cur, kind) {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  const datePrefix = `${y}.${m}.${d}`;

  if (kind === 'date') {
    const match = cur.match(new RegExp(`^${datePrefix.replace(/\./g, '\\.')}\\.(\\d+)$`));
    const build = match ? Number(match[1]) + 1 : 1;
    return `${datePrefix}.${build}`;
  }

  const parts = cur.split('.').map((n) => parseInt(n, 10));
  const major = Number.isFinite(parts[0]) ? parts[0] : 1;
  const minor = Number.isFinite(parts[1]) ? parts[1] : 0;
  const patch = Number.isFinite(parts[2]) ? parts[2] : 0;

  if (kind === 'major') return `${major + 1}.0.0`;
  if (kind === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

const updated = nextVersion(current, mode);
const updatedAt = new Date().toISOString().slice(0, 10);

fs.writeFileSync(versionFile, JSON.stringify({ version: updated, updatedAt }, null, 2) + '\n');

const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.version = updated;
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');

const html = fs.readFileSync(htmlFile, 'utf8');
const nextHtml = html
  .replace(/(const APP_VERSION = ')[^']*(';)/, `$1${updated}$2`)
  .replace(/(<span id="app-version" class="footer-version">)v?[^<]*(<\/span>)/, `$1v${updated}$2`);
fs.writeFileSync(htmlFile, nextHtml);

console.log(`Bumped version: v${current} -> v${updated}`);
