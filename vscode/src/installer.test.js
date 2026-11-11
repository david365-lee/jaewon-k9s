'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { artifact, verify } = require('./installer');

test('selects official platform and CPU artifacts', () => {
  for (const platform of ['win32', 'darwin', 'linux']) {
    for (const arch of ['x64', 'arm64']) {
      const k9s = artifact('k9s', platform, arch);
      assert.match(k9s.url, /^https:\/\/github.com\/derailed\/k9s\/releases\/download\/v0.51.0\//);
      assert.equal(k9s.filename.endsWith('.zip'), platform === 'win32');
      assert.match(artifact('kubectl', platform, arch).url, /^https:\/\/dl.k8s.io\/release\/v1.37.2\/bin\//);
    }
  }
  assert.throws(() => artifact('k9s', 'linux', 'ia32'), /unavailable/);
});

test('verifies single-file and release-list checksums and rejects tampering', () => {
  const data = Buffer.from('verified executable');
  const hash = createHash('sha256').update(data).digest('hex');
  verify(data, Buffer.from(hash), 'kubectl');
  verify(data, Buffer.from(`${'0'.repeat(64)}  other.zip\n${hash}  k9s.zip\n`), 'k9s.zip');
  assert.throws(() => verify(Buffer.from('tampered'), Buffer.from(hash), 'kubectl'), /verification failed/);
  assert.throws(() => verify(data, Buffer.from(`${hash}  other.zip`), 'k9s.zip'), /verification failed/);
  assert.throws(() => verify(data, Buffer.from('invalid'), 'kubectl'), /verification failed/);
});
