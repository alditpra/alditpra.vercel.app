const ENTITY_KEY_PATTERN = /^(context|prompt):[a-zA-Z0-9-]+$/;

export function sanitizeEntityKeys(
  value: unknown,
  validKeys: Set<string>,
  limit: number
): string[] {
  if (!Array.isArray(value)) return [];

  const output: string[] = [];
  const seen = new Set<string>();
  for (const key of value) {
    if (typeof key !== "string" || !ENTITY_KEY_PATTERN.test(key)) continue;
    if (!validKeys.has(key) || seen.has(key)) continue;
    seen.add(key);
    output.push(key);
    if (output.length >= limit) break;
  }
  return output;
}

export function readStoredArray(key: string): unknown[] {
  try {
    const value = localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function readStoredString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStoredArray(key: string, value: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The site remains usable when browser storage is blocked.
  }
}
