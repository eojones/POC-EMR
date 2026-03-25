import type { Task } from "@/domain/models";
import { db } from "../db";

export const taskRepository = {
  async replaceAll(tasks: Task[]) {
    await db.tasks.clear();
    await db.tasks.bulkAdd(tasks);
  },
  async getAll(): Promise<Task[]> {
    return db.tasks.toArray();
  },
};
