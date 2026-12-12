import { Backup } from "@rodkisten/jardim-contracts";
const encoder = new TextEncoder(),
  decoder = new TextDecoder("utf-8", { fatal: true });
const magic = encoder.encode("JARDIM01");
const limit = 32 * 1024 * 1024;
const iterations = 600000;
export async function key(password: string, salt: Uint8Array<ArrayBuffer>) {
  if (password.length < 12 || password.length > 1024)
    throw Error("Use uma senha de 12 a 1024 caracteres.");
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function sealBackup(input: unknown, password: string) {
  const backup = Backup.parse(input);
  const plain = encoder.encode(JSON.stringify(backup));
  if (plain.length > limit) throw Error("Backup excede 32 MiB.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const header = new Uint8Array(36);
  header.set(magic);
  header.set(salt, 8);
  header.set(iv, 24);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: header },
    await key(password, salt),
    plain,
  );
  return new Blob([header, encrypted], { type: "application/octet-stream" });
}
export async function openBackup(file: Blob, password: string) {
  if (file.size < 52 || file.size > limit + 52)
    throw Error("Tamanho de backup inválido.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!magic.every((v, i) => bytes[i] === v))
    throw Error("Formato de backup desconhecido.");
  const header = bytes.slice(0, 36);
  let plain: ArrayBuffer;
  try {
    plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: header.slice(24), additionalData: header },
      await key(password, header.slice(8, 24)),
      bytes.slice(36),
    );
  } catch {
    throw Error("Senha incorreta ou arquivo alterado.");
  }
  return Backup.parse(JSON.parse(decoder.decode(plain)));
}
