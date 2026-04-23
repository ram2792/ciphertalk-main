function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return window.btoa(binary);
}

function base64ToArrayBuffer(base64) {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export async function generateKeyPair() {
  const keyPair = await window.crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256'
    },
    true,
    ['encrypt', 'decrypt']
  );

  const publicKeySpki = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
  const privateKeyPkcs8 = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    publicKeyBase64: arrayBufferToBase64(publicKeySpki),
    privateKeyBase64: arrayBufferToBase64(privateKeyPkcs8)
  };
}

export function getStoredPrivateKey() {
  return localStorage.getItem('ct_private_key');
}

export function storePrivateKey(privateKeyBase64) {
  localStorage.setItem('ct_private_key', privateKeyBase64);
}

export function getStoredPublicKey() {
  return localStorage.getItem('ct_public_key');
}

export function clearStoredKeys() {
  localStorage.removeItem('ct_private_key');
  localStorage.removeItem('ct_public_key');
}

export async function importPublicKey(base64) {
  const buffer = base64ToArrayBuffer(base64);
  return window.crypto.subtle.importKey(
    'spki',
    buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
}

export async function importPrivateKey(base64) {
  const buffer = base64ToArrayBuffer(base64);
  return window.crypto.subtle.importKey(
    'pkcs8',
    buffer,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
}

export async function encryptMessage(messageText, receiverPublicKeyBase64, senderPublicKeyBase64) {
  const aesKey = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const plaintextBytes = new TextEncoder().encode(messageText);

  const encryptedContentBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    plaintextBytes
  );

  const rawAesKey = await window.crypto.subtle.exportKey('raw', aesKey);

  const receiverPublicKey = await importPublicKey(receiverPublicKeyBase64);
  const senderPublicKey = await importPublicKey(senderPublicKeyBase64);

  const encryptedKeyBuf = await window.crypto.subtle.encrypt({ name: 'RSA-OAEP' }, receiverPublicKey, rawAesKey);
  const senderEncryptedKeyBuf = await window.crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    senderPublicKey,
    rawAesKey
  );

  return {
    encryptedContent: arrayBufferToBase64(encryptedContentBuf),
    encryptedKey: arrayBufferToBase64(encryptedKeyBuf),
    senderEncryptedKey: arrayBufferToBase64(senderEncryptedKeyBuf),
    iv: arrayBufferToBase64(iv.buffer)
  };
}

export async function decryptMessage(encryptedContent, encryptedKey, iv, privateKeyBase64) {
  try {
    if (!privateKeyBase64) return null;

    const privateKey = await importPrivateKey(privateKeyBase64);

    const encryptedKeyBuf = base64ToArrayBuffer(encryptedKey);
    const rawAesKeyBuf = await window.crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, encryptedKeyBuf);

    const aesKey = await window.crypto.subtle.importKey(
      'raw',
      rawAesKeyBuf,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    const ivBuf = base64ToArrayBuffer(iv);
    const encryptedContentBuf = base64ToArrayBuffer(encryptedContent);

    const decryptedBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(ivBuf) },
      aesKey,
      encryptedContentBuf
    );

    return new TextDecoder().decode(decryptedBuf);
  } catch (_err) {
    return null;
  }
}

