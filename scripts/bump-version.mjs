import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const mode = (process.argv[2] || 'patch').toLowerCase();

const versionFile = path.join(root, 'version.json');
const pkgFile = path.join(root, 'package.json');
const htmlFile = path.join(root, 'index.html');

const versionData = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
const current = String(versionData.version || '1.0.0').trim().replace(/^v/i, '');

function safeGit(cmd) {
  try {
    return execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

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
const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const updatedAt = nowIso.slice(0, 10);
const prevBuildNumber = Number.isFinite(Number(versionData.buildNumber)) ? Number(versionData.buildNumber) : 0;
const buildNumber = prevBuildNumber + 1;

const rawCommit = (process.env.GITHUB_SHA || safeGit('git rev-parse --short HEAD') || '').trim();
const commit = rawCommit ? rawCommit.slice(0, 7) : '';
const branch = (process.env.GITHUB_REF_NAME || safeGit('git rev-parse --abbrev-ref HEAD') || versionData.branch || 'main').trim();
const environment = (process.env.BUILD_ENV || versionData.environment || 'production').trim();

const nextBuildInfo = {
  version: updated,
  buildNumber,
  buildDate: nowIso,
  updatedAt,
  commit,
  branch,
  environment
};

fs.writeFileSync(versionFile, JSON.stringify(nextBuildInfo, null, 2) + '\n');

const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.version = updated;
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');

const footerSummaryParts = [`v${updated}`, `Build #${buildNumber}`];
if (commit) footerSummaryParts.push(commit);
footerSummaryParts.push(updatedAt);
if (branch) footerSummaryParts.push(branch);
const footerSummary = footerSummaryParts.join(' · ');

const html = fs.readFileSync(htmlFile, 'utf8');
const nextHtml = html
  .replace(/(const APP_VERSION = ')[^']*(';)/, `$1${updated}$2`)
  .replace(/(const APP_BUILD_INFO = )\{[^;\n]*\}(;)/, `$1${JSON.stringify(nextBuildInfo)}$2`)
  .replace(/(<(?:span|button)[^>]*id="app-version"[^>]*>)[^<]*(<\/(?:span|button)>)/, `$1${footerSummary}$2`);
fs.writeFileSync(htmlFile, nextHtml);

console.log(`Bumped version: v${current} -> v${updated} (Build #${buildNumber}${commit ? ` · ${commit}` : ''} · ${branch})`);
