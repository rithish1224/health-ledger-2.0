#!/usr/bin/env node
/**
 * Generate RSA-2048 key pair for AES key wrapping
 * Run once: node scripts/generate-keys.js
 * Store private key SECURELY - never commit to git
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const keysDir = path.join(__dirname, '../keys');

if (!fs.existsSync(keysDir)) {
  fs.mkdirSync(keysDir, { mode: 0o700 }); // Only owner can access
}

console.log('Generating RSA-2048 key pair...');

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const privatePath = path.join(keysDir, 'rsa_private.pem');
const publicPath = path.join(keysDir, 'rsa_public.pem');

fs.writeFileSync(privatePath, privateKey, { mode: 0o600 }); // Owner read-write only
fs.writeFileSync(publicPath, publicKey, { mode: 0o644 });

console.log('✅ Keys generated:');
console.log(`   Private: ${privatePath} (KEEP SECRET - never commit to git)`);
console.log(`   Public:  ${publicPath}`);
console.log('');
console.log('⚠️  Add keys/ to .gitignore immediately.');
console.log('⚠️  In production, use a KMS (AWS KMS, Google Cloud KMS, HashiCorp Vault)');
console.log('⚠️  The private key protects ALL patient data. Guard it accordingly.');
