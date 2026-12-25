export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function makeSalt(): string {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return Array.from(a)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  if (salt.startsWith("pbkdf2:")) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
    return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, "0")).join("");
  }
  return sha256Hex(salt + pin);
}

export async function verifyPin(pin: string, salt: string, hash: string): Promise<boolean> {
  const actual = await hashPin(pin, salt);
  let difference = actual.length ^ hash.length;
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ (hash.charCodeAt(i) || 0);
  return difference === 0;
}

export function generateMemberCode(name: string, existing: Set<string>): string {
  const prefix =
    name.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 3).padEnd(3, "X");
  for (let i = 0; i < 50; i++) {
    const code = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
    if (!existing.has(code)) return code;
  }
  // Fallback: append timestamp
  return `${prefix}${(Date.now() % 10000).toString().padStart(4, "0")}`;
}
