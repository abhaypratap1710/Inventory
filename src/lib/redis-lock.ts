/**
 * Redis Distributed Lock Utility
 *
 * Implements a simple distributed lock using SET NX EX pattern.
 * This ensures that only one process can hold a lock at a time,
 * preventing race conditions in reservation creation.
 *
 * For production, consider using Redlock algorithm for multi-node Redis.
 */

import redis from "./redis";
import { v4 as uuidv4 } from "uuid";

export interface Lock {
  key: string;
  token: string;
}

const DEFAULT_LOCK_TTL_MS = 5000; // 5 seconds max lock hold time

/**
 * Acquire a distributed lock for a given key.
 * Returns the lock object if acquired, null if already locked.
 */
export async function acquireLock(
  key: string,
  ttlMs: number = DEFAULT_LOCK_TTL_MS
): Promise<Lock | null> {
  const lockKey = `lock:${key}`;
  const token = uuidv4();
  const ttlSeconds = Math.ceil(ttlMs / 1000);

  // SET NX EX - atomic set if not exists with expiry
  const result = await redis.set(lockKey, token, {
    nx: true,
    ex: ttlSeconds,
  });

  if (result === null) {
    // Lock already held by another process
    return null;
  }

  return { key: lockKey, token };
}

/**
 * Release a distributed lock.
 * Uses Lua script to ensure atomic check-and-delete (prevents releasing someone else's lock).
 */
export async function releaseLock(lock: Lock): Promise<boolean> {
  // Lua script: only delete if token matches (prevents releasing others' locks)
  const luaScript = `
    if redis.call("GET", KEYS[1]) == ARGV[1] then
      return redis.call("DEL", KEYS[1])
    else
      return 0
    end
  `;

  const result = await redis.eval(luaScript, [lock.key], [lock.token]);
  return result === 1;
}

/**
 * Execute a function while holding a distributed lock.
 * Automatically acquires and releases the lock.
 * Throws if lock cannot be acquired.
 */
export async function withLock<T>(
  key: string,
  fn: () => Promise<T>,
  ttlMs: number = DEFAULT_LOCK_TTL_MS
): Promise<T> {
  const lock = await acquireLock(key, ttlMs);

  if (!lock) {
    throw new LockAcquisitionError(`Failed to acquire lock for key: ${key}`);
  }

  try {
    return await fn();
  } finally {
    await releaseLock(lock);
  }
}

export class LockAcquisitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LockAcquisitionError";
  }
}
