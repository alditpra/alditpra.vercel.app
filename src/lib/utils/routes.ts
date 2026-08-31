import type { EntityRoute, EntityType } from "$lib/types/content";

export const ENTITY_ROUTE_TYPES: EntityType[] = ["context", "prompt"];

export function readEntityRoute(url: URL): EntityRoute | null {
  for (const type of ENTITY_ROUTE_TYPES) {
    const id = url.searchParams.get(type)?.trim();
    if (id) return { type, id };
  }
  return null;
}

export function writeEntityRoute(
  source: URL,
  type: EntityType | null,
  id: string | null
): URL {
  const next = new URL(source);
  for (const key of ENTITY_ROUTE_TYPES) next.searchParams.delete(key);
  if (type && id) next.searchParams.set(type, id);
  return next;
}
