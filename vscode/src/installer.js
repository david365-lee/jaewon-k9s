'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const https = require('node:https');
const { createHash } = require('node:crypto');

const versions = { k9s: 'v0.51.0', kubectl: 'v1.37.2' };

function download(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5 || new URL(url).protocol !== 'https:') return reject(new Error('Invalid download redirect'));
    const request = https.get(url, { headers: { 'User-Agent': 'Jaewon-K9s-VSCode' } }, response => {
      if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
        response.resume();
        resolve(download(new URL(response.headers.location, url).href, redirects + 1));
        return;
      }
      if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`Download failed: HTTP ${response.statusCode}`));
        return;
      }
      let size = 0;
      const chunks = [];
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 150 * 1024 * 1024) response.destroy(new Error('Download exceeds size limit'));
        else chunks.push(chunk);
      });
      response.on('error', reject);
      response.on('end', () => resolve(Buffer.concat(chunks)));
    });
    const deadline = setTimeout(() => request.destroy(new Error('Download timed out')), 120000);
    request.on('close', () => clearTimeout(deadline));
    request.on('error', reject);
  });
}

function artifact(name, platform = process.platform, arch = process.arch) {
  const os = { win32: 'Windows', darwin: 'Darwin', linux: 'Linux' }[platform];
  const cpu = { x64: 'amd64', arm64: 'arm64' }[arch];
  if (!os || !cpu) throw new Error(`Automatic installation is unavailable for ${platform}/${arch}`);
  const binary = name + (platform === 'win32' ? '.exe' : '');
  if (name === 'k9s') {
    const filename = `k9s_${os}_${cpu}.${platform === 'win32' ? 'zip' : 'tar.gz'}`;
    const base = `https://github.com/derailed/k9s/releases/download/${versions.k9s}`;
    return { binary, filename, url: `${base}/${filename}`, checksumUrl: `${base}/checksums.sha256` };
  }
  if (name !== 'kubectl') throw new Error('Unknown dependency');
  const url = `https://dl.k8s.io/release/${versions.kubectl}/bin/${platform === 'win32' ? 'windows' : platform}/${cpu}/${binary}`;
  return { binary, filename: binary, url, checksumUrl: `${url}.sha256` };
}

function verify(data, checksum, filename) {
  const lines = checksum.toString('utf8').trim().split(/\r?\n/);
  const entry = lines.find(line => {
    const fields = line.trim().split(/\s+/);
    return fields.length === 1 || fields[1].replace(/^\*/, '') === filename;
  });
  const expected = entry?.trim().split(/\s+/)[0];
  if (!/^[a-f0-9]{64}$/i.test(expected || '') || createHash('sha256').update(data).digest('hex') !== expected.toLowerCase()) {
    throw new Error(`SHA-256 verification failed: ${filename}`);
  }
}

function managedPath(root, name) {
  return path.join(root, 'tools', `${name}-${versions[name]}-${process.platform}-${process.arch}`, name + (process.platform === 'win32' ? '.exe' : ''));
}

async function install(root, name, fetch = download) {
  const spec = artifact(name);
  const destination = managedPath(root, name);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const staging = await fs.mkdtemp(path.join(path.dirname(destination), '.install-'));
  try {
    const data = await fetch(spec.url);
    const checksum = await fetch(spec.checksumUrl);
    verify(data, checksum, spec.filename);
    const candidate = path.join(staging, spec.binary);
    if (name === 'kubectl') await fs.writeFile(candidate, data);
    else if (process.platform === 'win32') {
      const zip = new (require('adm-zip'))(data);
      const entry = zip.getEntry(spec.binary);
      if (!entry || entry.isDirectory) throw new Error('K9s executable is missing from archive');
      await fs.writeFile(candidate, entry.getData());
    } else {
      const archive = path.join(staging, 'download.tar.gz');
      await fs.writeFile(archive, data);
      await require('tar').x({ file: archive, cwd: staging, strict: true,
        filter: (entryPath, entry) => entryPath === spec.binary && entry.type === 'File' });
    }
    await fs.chmod(candidate, 0o755);
    await fs.rename(candidate, destination);
    return destination;
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}

module.exports = { install, managedPath, artifact, verify, download };
