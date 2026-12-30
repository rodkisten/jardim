const magic = new TextEncoder().encode("JLIFE001");
const headerSize = magic.length + 16 + 12;
export const backupLimit = 64 * 1024 * 1024;
const manifestLimit = 8 * 1024 * 1024;
export const backupFileLimit = backupLimit + headerSize + 16;

async function backupKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12 || password.length > 1024)
    throw new Error("Senha inválida.");
  const secret = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    secret, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

/** Versioned binary envelope, with authenticated header and independent random salt/IV. */
export async function sealLifeBackup(manifest: unknown, parts: Blob[], password: string) {
  const json = new TextEncoder().encode(JSON.stringify(manifest));
  if (json.length > manifestLimit) throw new Error("Manifesto excede o limite.");
  const length = new ArrayBuffer(4);
  new DataView(length).setUint32(0, json.length);
  const plaintext = new Blob([length, json, ...parts]);
  if (plaintext.size > backupLimit) throw new Error("Backup excede 64 MiB.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const header = new Uint8Array(headerSize);
  header.set(magic);
  header.set(salt, magic.length);
  header.set(iv, magic.length + 16);
  const key = await backupKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: header }, key, await plaintext.arrayBuffer(),
  );
  return new Blob([header, ciphertext], { type: "application/octet-stream" });
}

export async function openLifeBackup(file: Blob, password: string) {
  if (file.size <= headerSize + 20 || file.size > backupFileLimit)
    throw new Error("Tamanho do backup inválido.");
  const header = new Uint8Array(await file.slice(0, headerSize).arrayBuffer());
  if (!magic.every((byte, index) => header[index] === byte))
    throw new Error("Formato inválido.");
  const salt = header.slice(magic.length, magic.length + 16);
  const iv = header.slice(magic.length + 16);
  const key = await backupKey(password, salt);
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: header }, key, await file.slice(headerSize).arrayBuffer(),
  );
  const size = new DataView(data).getUint32(0);
  if (!size || size > manifestLimit || size > data.byteLength - 4)
    throw new Error("Manifesto inválido.");
  const manifest: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(data, 4, size)));
  return { manifest, media: new Blob([data]).slice(4 + size) };
}
