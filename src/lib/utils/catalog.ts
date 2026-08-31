import type {
  CatalogData,
  ContextItem,
  EntityType,
  PromptItem
} from "$lib/types/content";

export interface CategoryCount {
  name: string;
  count: number;
}

export type CatalogEntity =
  | { type: "context"; item: ContextItem }
  | { type: "prompt"; item: PromptItem };

export function normalize(value: string): string {
  return String(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("id-ID");
}

export function getCategoryLayout<T extends { category: string }>(
  items: T[],
  activeCategory: string,
  limit = 4
): { visible: CategoryCount[]; overflow: CategoryCount[] } {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  const ordered = [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((left, right) =>
      right.count - left.count || left.name.localeCompare(right.name, "id-ID")
    );
  const visible = ordered.slice(0, limit);
  const overflow = ordered.slice(limit);
  const activeOverflowIndex = overflow.findIndex(({ name }) => name === activeCategory);

  if (activeOverflowIndex >= 0 && visible.length) {
    const promoted = overflow[activeOverflowIndex];
    overflow[activeOverflowIndex] = visible[visible.length - 1];
    visible[visible.length - 1] = promoted;
    overflow.sort((left, right) => ordered.indexOf(left) - ordered.indexOf(right));
  }

  return { visible, overflow };
}

export function filterContexts(
  items: ContextItem[],
  filter: string,
  query: string
): ContextItem[] {
  const needle = normalize(query);
  return [...items]
    .sort((left, right) => Number(right.featured) - Number(left.featured))
    .filter((item) => {
      const haystack = normalize([
        item.title,
        item.summary,
        item.type,
        item.category,
        ...item.tags,
        item.context
      ].join(" "));
      return (filter === "Semua" || item.category === filter)
        && (!needle || haystack.includes(needle));
    });
}

export function filterPrompts(
  items: PromptItem[],
  filter: string,
  query: string
): PromptItem[] {
  const needle = normalize(query);
  return [...items]
    .sort((left, right) => Number(right.featured) - Number(left.featured))
    .filter((item) => {
      const haystack = normalize([
        item.title,
        item.summary,
        item.category,
        ...item.tags,
        item.prompt
      ].join(" "));
      return (filter === "Semua" || item.category === filter)
        && (!needle || haystack.includes(needle));
    });
}

export function searchCatalogs(data: CatalogData, query: string): CatalogEntity[] {
  const needle = normalize(query.trim());
  const curated = new Set([
    "context-001",
    "context-002",
    "prompt-001",
    "prompt-004",
    "prompt-006"
  ]);
  const records: CatalogEntity[] = [
    ...data.contexts.map((item) => ({ type: "context" as const, item })),
    ...data.prompts.map((item) => ({ type: "prompt" as const, item }))
  ];

  return records.filter(({ type, item }) => {
    if (!needle) return curated.has(item.id);
    const fields = type === "context"
      ? [item.title, item.summary, item.type, item.category, ...item.tags, item.context]
      : [item.title, item.summary, item.category, ...item.tags, item.prompt];
    return normalize(fields.join(" ")).includes(needle);
  }).slice(0, 9);
}

export function getValidEntityKeys(data: CatalogData): Set<string> {
  return new Set([
    ...data.contexts.map((item) => `context:${item.id}`),
    ...data.prompts.map((item) => `prompt:${item.id}`)
  ]);
}

export function getEntity(data: CatalogData, type: EntityType, id: string) {
  if (type === "context") return data.contexts.find((item) => item.id === id) ?? null;
  return data.prompts.find((item) => item.id === id) ?? null;
}
