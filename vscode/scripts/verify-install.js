'use strict';
// Downloads into an explicitly supplied test directory; never changes PATH or VS Code settings.
const { install } = require('../src/installer');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

(async () => {
  if (!process.argv[2]) throw new Error('Provide a test installation directory');
  const root = path.resolve(process.argv[2]);
  for (const name of ['k9s', 'kubectl']) {
    const executable = await install(root, name);
    const output = execFileSync(executable, name === 'k9s' ? ['version'] : ['version', '--client=true'], { encoding: 'utf8', timeout: 15000 });
    console.log(`${name}: ${executable}\n${output}`);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
