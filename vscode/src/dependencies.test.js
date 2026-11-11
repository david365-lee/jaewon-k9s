'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ensureDependencies } = require('./dependencies');

function host(actions = []) {
  const warnings = [], commands = [], urls = [];
  const values = {};
  return { warnings, commands, urls, values, vscode: {
    env: { language: 'ko', openExternal: async url => urls.push(url) },
    Uri: { parse: value => value },
    workspace: { getConfiguration: () => ({ get: (key, fallback) => values[key] ?? fallback }) },
    window: { showWarningMessage: async (...args) => { warnings.push(args); return actions.shift(); } },
    commands: { executeCommand: async (...args) => commands.push(args) }
  } };
}

test('checks both clients without contacting a cluster', async () => {
  const h = host(), calls = [];
  assert.equal(await ensureDependencies(h.vscode, async (...args) => calls.push(args)), true);
  assert.deepEqual(calls.map(c => c.slice(0, 2)), [['k9s', ['version']], ['kubectl', ['version', '--client=true']]]);
});

test('missing K9s offers an installation guide and stops launch', async () => {
  const h = host(['설치 안내']);
  assert.equal(await ensureDependencies(h.vscode, async () => { throw new Error('ENOENT'); }), false);
  assert.deepEqual(h.urls, ['https://k9scli.io/topics/install/']);
  assert.match(h.warnings[0][0], /K9s.*ENOENT/);
});

test('kubectl failure opens the matching setting', async () => {
  const h = host(['실행 경로 설정']);
  assert.equal(await ensureDependencies(h.vscode, async file => { if (file === 'kubectl') throw new Error('missing'); }), false);
  assert.deepEqual(h.commands, [['workbench.action.openSettings', 'jaewonK9s.kubectlPath']]);
});

test('retry reads the corrected executable path', async () => {
  const h = host(['다시 확인']);
  const calls = [];
  assert.equal(await ensureDependencies(h.vscode, async file => {
    calls.push(file);
    if (file === 'k9s') { h.values.k9sPath = 'C:\\tools\\k9s.exe'; throw new Error('missing'); }
  }), true);
  assert.deepEqual(calls, ['k9s', 'C:\\tools\\k9s.exe', 'kubectl']);
});

test('dismissal stops without installing or changing settings', async () => {
  const h = host();
  assert.equal(await ensureDependencies(h.vscode, async () => { throw new Error('timeout'); }), false);
  assert.deepEqual(h.commands, []);
  assert.deepEqual(h.urls, []);
});

test('automatically installs a missing default executable and uses its absolute path', async () => {
  const h = host(), paths = {}, installs = [];
  h.vscode.ProgressLocation = { Notification: 15 };
  h.vscode.window.withProgress = async (options, task) => task();
  const execute = async file => {
    if (file !== 'kubectl' && file !== '/downloaded/k9s') throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  };
  assert.equal(await ensureDependencies(h.vscode, execute, {
    root: '/storage', paths, install: async (root, name) => { installs.push(name); return '/downloaded/k9s'; }
  }), true);
  assert.deepEqual(installs, ['k9s']);
  assert.equal(paths.k9sPath, '/downloaded/k9s');
  assert.equal(h.warnings.length, 0);
});

test('reuses an existing managed executable without downloading again', async () => {
  const h = host(), paths = {};
  assert.equal(await ensureDependencies(h.vscode, async file => {
    if (file === 'k9s') throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  }, { root: '/storage', paths, install: () => { throw new Error('Unexpected download'); } }), true);
  assert.match(paths.k9sPath, /k9s-v0\.51\.0/);
});

test('custom paths and permission errors do not trigger automatic downloads', async () => {
  for (const custom of [false, true]) {
    const h = host();
    if (custom) h.values.k9sPath = '/custom/k9s';
    let installs = 0;
    assert.equal(await ensureDependencies(h.vscode, async () => {
      throw Object.assign(new Error('cannot run'), { code: custom ? 'ENOENT' : 'EACCES' });
    }, { root: '/storage', install: () => { installs++; } }), false);
    assert.equal(installs, 0);
  }
});

test('failed automatic install offers recovery and does not continue launch', async () => {
  const h = host();
  h.vscode.ProgressLocation = { Notification: 15 };
  h.vscode.window.withProgress = async (options, task) => task();
  assert.equal(await ensureDependencies(h.vscode, async () => {
    throw Object.assign(new Error('missing'), { code: 'ENOENT' });
  }, { root: '/storage', install: async () => { throw new Error('SHA-256 verification failed'); } }), false);
  assert.match(h.warnings[0][0], /SHA-256/);
});
