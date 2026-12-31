import fs from 'fs';
import { execSync } from 'child_process';

const rawTag = process.argv[2] || '';
const version = rawTag.replace(/^v/i, '').trim();

function extractFromChangelog(ver) {
  if (!ver || !fs.existsSync('CHANGELOG.md')) return null;
  const content = fs.readFileSync('CHANGELOG.md', 'utf-8').replace(/\r\n/g, '\n');
  const escaped = ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const headerRe = new RegExp(`^## \\[${escaped}\\][^\\n]*\\n`, 'm');
  const match = headerRe.exec(content);
  if (!match) return null;

  const start = match.index + match[0].length;
  const rest = content.slice(start);
  const nextSection = rest.search(/^## \[/m);
  const section = (nextSection === -1 ? rest : rest.slice(0, nextSection))
    .replace(/\n---\s*$/, '')
    .trim();

  return section || null;
}

function fallbackFromGitLog(tag) {
  try {
    const prevTag = execSync(`git describe --tags --abbrev=0 "${tag}^"`, {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const range = prevTag ? `${prevTag}..${tag}` : tag;
    const commits = execSync(`git log ${range} --pretty=format:"- %s"`, {
      encoding: 'utf-8',
    }).trim();
    if (commits) {
      return `### Changes in ${tag}\n\n${commits}`;
    }
  } catch {
    // ignore fallback errors
  }
  return `### Gambitly ${tag}\n\nWindows installer (\`Gambitly-Setup-${version}.exe\`) and portable archive (\`Gambitly-${version}-win-x64.zip\`).`;
}

const body = extractFromChangelog(version) || fallbackFromGitLog(rawTag || `v${version}`);
const footer = `\n\n---\n**Recommended download:** \`Gambitly-Setup-${version}.exe\` *(includes Desktop/Start Menu shortcuts and one-click auto-updates)*`;

process.stdout.write(`${body}${footer}\n`);
