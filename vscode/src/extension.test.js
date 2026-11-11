'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(check) {
  const registered = {}, saved = [], errors = [];
  let pickerCalls = 0;
  const vscode = {
    env: { language: 'en' },
    workspace: { getConfiguration: () => ({ get: (key, fallback) => fallback }) },
    commands: { registerCommand: (name, fn) => { registered[name] = fn; return {}; } },
    window: {
      registerWebviewViewProvider: () => ({}),
      showQuickPick: async () => { pickerCalls++; },
      showErrorMessage: async message => errors.push(message)
    }
  };
  const mod = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'extension.js'), 'utf8'), {
    module: mod,
    require: name => name === 'vscode' ? vscode :
      name === './dependencies' ? { ensureDependencies: check } :
      name === './launcher' ? { launcherProvider: () => ({}) } :
      name.startsWith('./') ? require(name) : require(name)
  });
  const context = { subscriptions: [], globalState: {
    get: () => false, update: async (...args) => saved.push(args)
  } };
  return { mod, context, registered, saved, errors, pickerCalls: () => pickerCalls };
}

test('failed first setup is not remembered and launch stops before context selection', async () => {
  let checks = 0;
  const h = load(async () => { checks++; return false; });
  await h.mod.exports.activate(h.context);
  await h.registered['jaewonK9s.open']();
  assert.equal(checks, 2);
  assert.deepEqual(h.saved, []);
  assert.equal(h.pickerCalls(), 0);
  assert.deepEqual(h.errors, []);
});

test('startup checks dependencies even after an earlier successful setup', async () => {
  let checks = 0;
  const h = load(async () => { checks++; return true; });
  h.context.globalState.get = () => true;
  await h.mod.exports.activate(h.context);
  assert.equal(checks, 1);
  assert.deepEqual(h.saved, []);
});

test('activation and concurrent open share a single setup prompt', async () => {
  let finish, checks = 0;
  const h = load(() => { checks++; return new Promise(resolve => { finish = resolve; }); });
  const activation = h.mod.exports.activate(h.context);
  const opening = h.registered['jaewonK9s.open']();
  assert.equal(checks, 1);
  finish(false);
  await Promise.all([activation, opening]);
  assert.equal(h.pickerCalls(), 0);
});
