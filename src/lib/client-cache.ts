const memoryCache = new Map<string, unknown>();

export function getClientCache<T>(key: string): T | null {
  if (!memoryCache.has(key)) return null;
  return memoryCache.get(key) as T;
}

export function setClientCache<T>(key: string, value: T): void {
  memoryCache.set(key, value);
}

export function clearClientCache(): void {
  memoryCache.clear();
}
