import type { EntityType } from "@/domain/models";

/** One in-flight mutation per entity — last write wins for PoC replay order */
export function queueItemId(entityType: EntityType, entityId: string) {
  return `q:${entityType}:${entityId}`;
}
