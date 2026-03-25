import { db } from "./db";

export const META_KEYS = {
  lastFullSyncAt: "lastFullSyncAt",
  hasCompletedOnlineBootstrap: "hasCompletedOnlineBootstrap",
  demoUserEmail: "demoUserEmail",
} as const;

export async function getMeta(key: string): Promise<string | undefined> {
  const row = await db.meta.get(key);
  return row?.value;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}
