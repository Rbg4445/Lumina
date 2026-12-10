const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIST = path.join(__dirname, 'dist');
const ROOT = __dirname;
const NEW_VERSION = '9.9.9';

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (d) => hash.update(d));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function walkDir(dir, base = '') {
  const entries = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      entries.push(...await walkDir(fullPath, relativePath));
    } else {
      entries.push({ path: relativePath, fullPath });
    }
  }
  return entries;
}

async function main() {
  // Collect files from dist/ (web app)
  const distFiles = await walkDir(DIST);
  
  // Add electron/ files
  const electronDir = path.join(ROOT, 'electron');
  const electronFiles = await walkDir(electronDir, 'electron');
  
  // Add root package.json
  const rootFiles = [
    { path: 'package.json', fullPath: path.join(ROOT, 'package.json') }
  ];
  
  const allFiles = [...distFiles, ...electronFiles, ...rootFiles];
  
  // Generate update manifest
  const manifestFiles = [];
  for (const f of allFiles) {
    const hash = await sha256File(f.fullPath);
    manifestFiles.push({ path: f.path, sha256: hash });
  }
  manifestFiles.sort((a, b) => a.path.localeCompare(b.path));

  const updateManifest = {
    version: NEW_VERSION,
    files: manifestFiles,
  };

  const manifestPath = path.join(DIST, 'update', 'manifest.json');
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(manifestPath, JSON.stringify(updateManifest, null, 2));
  console.log('Generated update/manifest.json with', manifestFiles.length, 'files');

  // Generate root version.json
  const versionJson = { version: NEW_VERSION };
  fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify(versionJson, null, 2));
  console.log('Generated version.json');

  // Generate root manifest.json (for full installer fallback)
  const installerPath = path.join(__dirname, 'dist-electron', 'Lumina_Setup.exe');
  let installerSha256 = null;
  if (fs.existsSync(installerPath)) {
    installerSha256 = await sha256File(installerPath);
  }
  const rootManifest = { version: NEW_VERSION, installer_sha256: installerSha256 || '' };
  fs.writeFileSync(path.join(DIST, 'manifest.json'), JSON.stringify(rootManifest, null, 2));
  console.log('Generated manifest.json (installer_sha256:', installerSha256 ? installerSha256.slice(0, 16) + '...' : 'N/A)');

  // Copy update files to dist/update/{version}/
  const updateDir = path.join(DIST, 'update', NEW_VERSION);
  // Also copy the electron files and package.json to update dir for HTTP serving
  const extraFiles = [
    { path: 'electron/main.cjs', fullPath: path.join(ROOT, 'electron', 'main.cjs') },
    { path: 'electron/preload.cjs', fullPath: path.join(ROOT, 'electron', 'preload.cjs') },
    { path: 'package.json', fullPath: path.join(ROOT, 'package.json') },
  ];
  const allCopyFiles = [...distFiles, ...extraFiles];
  for (const f of allCopyFiles) {
    const dest = path.join(updateDir, f.path);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(f.fullPath, dest);
  }
  console.log('Copied', allCopyFiles.length, 'files to update/', NEW_VERSION);
}

main().catch(console.error);
