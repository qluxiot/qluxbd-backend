import { CACHE_MANAGER, type Cache } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';

export type CacheNamespace = 'dashboard' | 'projects' | 'customers' | 'users' | 'minutes';

/**
 * Lightweight namespace-aware wrapper around Nest's in-memory CacheManager.
 * Tracks keys per namespace so mutations only invalidate affected caches
 * and user-scoped keys prevent cross-user data leakage.
 */
@Injectable()
export class AppCacheService {
  private readonly keysByNamespace = new Map<CacheNamespace, Set<string>>();

  constructor(@Inject(CACHE_MANAGER) private readonly cache: Cache) {}

  async getOrSet<T>(
    namespace: CacheNamespace,
    key: string,
    factory: () => Promise<T>,
    ttlMs?: number,
  ): Promise<T> {
    const fullKey = `${namespace}:${key}`;
    const cached = await this.cache.get<T>(fullKey);
    if (cached !== undefined) {
      return cached;
    }

    const value = await factory();
    await this.cache.set(fullKey, value, ttlMs);

    let set = this.keysByNamespace.get(namespace);
    if (!set) {
      set = new Set<string>();
      this.keysByNamespace.set(namespace, set);
    }
    set.add(fullKey);

    return value;
  }

  async invalidate(...namespaces: CacheNamespace[]): Promise<void> {
    const keysToDelete: string[] = [];
    for (const ns of namespaces) {
      const set = this.keysByNamespace.get(ns);
      if (set && set.size > 0) {
        keysToDelete.push(...set);
        set.clear();
      }
    }
    if (keysToDelete.length > 0) {
      await this.cache.mdel(keysToDelete);
    }
  }

  async clearAll(): Promise<void> {
    this.keysByNamespace.clear();
    await this.cache.clear();
  }
}
