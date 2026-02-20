/**
 * Encryption Service
 * AES-256-GCM for data encryption
 * RSA-2048 OAEP for AES key wrapping
 * 
 * NO fake encryption. NO simulation.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

let rsaPrivateKey = null;
let rsaPublicKey = null;

function loadRSAKeys() {
  if (rsaPrivateKey && rsaPublicKey) return;
  
  const privateKeyPath = path.resolve(process.env.RSA_PRIVATE_KEY_PATH);
  const publicKeyPath = path.resolve(process.env.RSA_PUBLIC_KEY_PATH);

  if (!fs.existsSync(privateKeyPath) || !fs.existsSync(publicKeyPath)) {
    throw new Error('RSA key files not found. Run: node scripts/generate-keys.js');
  }

  rsaPrivateKey = fs.readFileSync(privateKeyPath, 'utf8');
  rsaPublicKey = fs.readFileSync(publicKeyPath, 'utf8');
}

/**
 * Generate a new AES-256 key
 * @returns {Buffer} 32-byte key
 */
function generateAESKey() {
  return crypto.randomBytes(32);
}

/**
 * Encrypt data using AES-256-GCM
 * @param {Buffer|string} plaintext
 * @param {Buffer} aesKey - 32-byte key
 * @returns {{ ciphertext: string, iv: string, authTag: string }}
 */
function encryptAES(plaintext, aesKey) {
  const iv = crypto.randomBytes(12); // 96-bit IV for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', aesKey, iv);

  const data = Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext, 'utf8');
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

/**
 * Decrypt AES-256-GCM encrypted data
 * @param {{ ciphertext: string, iv: string, authTag: string }} encryptedData
 * @param {Buffer} aesKey
 * @returns {Buffer}
 */
function decryptAES(encryptedData, aesKey) {
  const { ciphertext, iv, authTag } = encryptedData;

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    aesKey,
    Buffer.from(iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, 'base64')),
    decipher.final(),
  ]);

  return decrypted;
}

/**
 * Wrap (encrypt) AES key using RSA-2048 OAEP (SHA-256)
 * @param {Buffer} aesKey - 32-byte AES key
 * @returns {string} base64-encoded wrapped key
 */
function wrapAESKeyWithRSA(aesKey) {
  loadRSAKeys();
  const wrapped = crypto.publicEncrypt(
    {
      key: rsaPublicKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    aesKey
  );
  return wrapped.toString('base64');
}

/**
 * Unwrap (decrypt) AES key using RSA private key
 * @param {string} wrappedKey - base64-encoded wrapped key
 * @returns {Buffer} 32-byte AES key
 */
function unwrapAESKeyWithRSA(wrappedKey) {
  loadRSAKeys();
  const aesKey = crypto.privateDecrypt(
    {
      key: rsaPrivateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    Buffer.from(wrappedKey, 'base64')
  );
  return aesKey;
}

/**
 * Full encrypt: generate AES key → encrypt data → wrap AES key with RSA
 * Returns everything needed to decrypt later
 * @param {string|Buffer} plaintext
 * @returns {{ encryptedData: object, wrappedKey: string }}
 */
function encryptRecord(plaintext) {
  const aesKey = generateAESKey();
  const encryptedData = encryptAES(plaintext, aesKey);
  const wrappedKey = wrapAESKeyWithRSA(aesKey);

  // Zero out the key from memory (best-effort in JS)
  aesKey.fill(0);

  return { encryptedData, wrappedKey };
}

/**
 * Full decrypt: unwrap AES key → decrypt data
 * @param {{ encryptedData: object, wrappedKey: string }} record
 * @returns {Buffer}
 */
function decryptRecord(record) {
  const { encryptedData, wrappedKey } = record;
  const aesKey = unwrapAESKeyWithRSA(wrappedKey);
  const plaintext = decryptAES(encryptedData, aesKey);
  aesKey.fill(0);
  return plaintext;
}

/**
 * Hash a value using SHA-256 (for storing searchable identifiers without exposing raw IDs)
 */
function hashIdentifier(value, salt) {
  return crypto
    .createHmac('sha256', salt || process.env.JWT_SECRET)
    .update(value)
    .digest('hex');
}

module.exports = {
  generateAESKey,
  encryptAES,
  decryptAES,
  wrapAESKeyWithRSA,
  unwrapAESKeyWithRSA,
  encryptRecord,
  decryptRecord,
  hashIdentifier,
};
