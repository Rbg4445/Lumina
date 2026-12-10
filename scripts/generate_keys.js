const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

console.log('Generating RSA-2048 key pair...');

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: {
    type: 'spki',
    format: 'pem'
  },
  privateKeyEncoding: {
    type: 'pkcs8',
    format: 'pem'
  }
});

const privatePath = path.join(__dirname, 'private.pem');
const publicPath = path.join(__dirname, 'public.pem');

fs.writeFileSync(privatePath, privateKey);
fs.writeFileSync(publicPath, publicKey);

console.log('RSA Keys generated successfully:');
console.log('- Private key saved to:', privatePath);
console.log('- Public key saved to:', publicPath);
console.log('\n--- Keep private.pem SAFE and secret! Do NOT distribute it. ---');
console.log('--- Embed public.pem inside main.cjs for verification. ---');
