const VARIABLE_PATTERN = /{{\s*([a-zA-Z0-9_]+)\s*}}/g;
const LONG_VALUE_KEYWORDS = [
  "teks",
  "data",
  "output",
  "naskah",
  "ringkasan",
  "instruksi",
  "materi",
  "draft",
  "ketentuan",
  "konteks",
  "kasus",
  "literatur",
  "referensi",
  "rubrik"
] as const;

export function extractVariables(template: string): string[] {
  const seen = new Set<string>();
  return Array.from(String(template).matchAll(VARIABLE_PATTERN))
    .map((match) => match[1])
    .filter((name) => {
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    });
}

export function buildPrompt(template: string, values: Record<string, string> = {}): string {
  return String(template).replace(VARIABLE_PATTERN, (_token, name: string) => {
    const value = String(values[name] || "").trim();
    return value || `{{${name}}}`;
  });
}

export function countWords(value: string): number {
  const text = String(value).trim();
  return text ? text.split(/\s+/u).length : 0;
}

export function variableLabel(name: string): string {
  return String(name)
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function isLongVariable(name: string): boolean {
  const normalized = String(name).toLocaleLowerCase("id-ID");
  return LONG_VALUE_KEYWORDS.some((keyword) => normalized.includes(keyword));
}
