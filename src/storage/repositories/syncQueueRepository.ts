import type { SyncQueueItem } from "@/domain/models";
import { db } from "../db";

export const syncQueueRepository = {
  async enqueue(item: SyncQueueItem) {
    await db.syncQueue.put(item);
  },
  async pendingOrdered(): Promise<SyncQueueItem[]> {
    const all = await db.syncQueue
      .filter((i) => i.status === "pending" || i.status === "failed")
      .toArray();
    return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async update(item: SyncQueueItem) {
    await db.syncQueue.put(item);
  },
  async remove(id: string) {
    await db.syncQueue.delete(id);
  },
  async get(id: string) {
    return db.syncQueue.get(id);
  },
  async all() {
    return db.syncQueue.toArray();
  },
};
