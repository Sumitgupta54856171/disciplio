import { Prisma } from "@prisma/client";

export type Transaction = Prisma.TransactionClient;

export async function lockUser(tx: Transaction, userId: string): Promise<void> {
  await tx.$executeRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

export async function lockTask(tx: Transaction, taskId: string): Promise<void> {
  await tx.$executeRaw`SELECT id FROM tasks WHERE id = ${taskId}::uuid FOR UPDATE`;
}

export async function lockFocusSession(tx: Transaction, sessionId: string): Promise<void> {
  await tx.$executeRaw`SELECT id FROM focus_sessions WHERE id = ${sessionId}::uuid FOR UPDATE`;
}

export function utcDate(value: string | Date): Date {
  if (value instanceof Date) return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
}
