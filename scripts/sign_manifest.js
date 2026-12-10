const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const privateKeyPath = path.join(__dirname, 'private.pem');
// The manifest can be in 'dist/manifest.json' (Vite output folder) or root (electron-client/dist/manifest.json)
const manifestPath = path.join(__dirname, '..', 'dist', 'manifest.json');
const signaturePath = path.join(__dirname, '..', 'dist', 'manifest.json.sig');

if (!fs.existsSync(privateKeyPath)) {
  console.error('Error: private.pem key file not found! Please run generate_keys.js first.');
  process.exit(1);
}

if (!fs.existsSync(manifestPath)) {
  console.error(`Error: manifest.json not found at ${manifestPath}! Make sure you build first.`);
  process.exit(1);
}

console.log('Signing manifest.json...');

try {
  const privateKey = fs.readFileSync(privateKeyPath, 'utf8');
  const manifestData = fs.readFileSync(manifestPath, 'utf8');

  const sign = crypto.createSign('SHA256');
  sign.update(manifestData);
  sign.end();

  const signature = sign.sign(privateKey, 'base64');
  fs.writeFileSync(signaturePath, signature, 'utf8');

  console.log('Manifest signed successfully!');
  console.log('Signature saved to:', signaturePath);
  console.log('Signature content (Base64):', signature.slice(0, 40) + '...');
} catch (e) {
  console.error('Signing failed:', e.message);
  process.exit(1);
}
