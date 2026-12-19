/**
 * Full production build: validate → astro build → search index → privacy check.
 *   npm run build            public site into dist/
 *   npm run build:private    creator preview into dist-private/ (needs private/content). NEVER deploy it.
 */
import { spawnSync } from 'node:child_process';
import { c, flag } from './_util';

const priv = flag('private');
const outDir = priv ? 'dist-private' : 'dist';
const env = { ...process.env, ...(priv ? { INCLUDE_PRIVATE: 'true' } : { INCLUDE_PRIVATE: '' }) };

function run(title: string, cmd: string, cmdArgs: string[]) {
  console.log(c.bold(`\n▶ ${title}`));
  const r = spawnSync(cmd, cmdArgs, { stdio: 'inherit', env, shell: process.platform === 'win32' });
  if (r.status !== 0) {
    console.error(c.red(`\nBuild stopped: "${title}" failed.`));
    process.exit(r.status ?? 1);
  }
}

if (priv) console.log(c.yellow('PRIVATE BUILD: includes creator-only content. Output goes to dist-private/ and must never be deployed.'));
run('Validate content', process.execPath, ['--import', 'tsx', 'scripts/validate.ts', ...(priv ? ['--include-private'] : [])]);
run('Build site', 'npx', ['astro', 'build']);
run('Build search index', 'npx', ['pagefind', '--site', outDir]);
if (!priv) run('Privacy check', process.execPath, ['--import', 'tsx', 'scripts/check-dist.ts', outDir]);
console.log(c.green(`\n✔ Done. Output: ${outDir}/ ${priv ? '(PRIVATE, do not deploy)' : '(safe to deploy)'}`));
