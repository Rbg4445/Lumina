const fs = require('fs');
const path = require('path');

const pkgPath = path.join(__dirname, 'package.json');
const configPath = path.join(__dirname, 'src', 'config.ts');

// 1. Read package.json
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const versionParts = pkg.version.split('.');
versionParts[2] = parseInt(versionParts[2], 10) + 1;
const newVersion = versionParts.join('.');

// Update package.json
pkg.version = newVersion;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2), 'utf8');

// 2. Update src/config.ts
if (fs.existsSync(configPath)) {
  let configContent = fs.readFileSync(configPath, 'utf8');
  configContent = configContent.replace(/version:\s*['\"].*?['\"]/, `version: '${newVersion}'`);
  fs.writeFileSync(configPath, configContent, 'utf8');
}

console.log('Successfully incremented version to: ' + newVersion);
