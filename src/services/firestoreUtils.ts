/** Firestore rejects undefined values, including optional fields nested in arrays. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => item === undefined ? null : stripUndefined(item)) as T;
  }
  if (value && typeof value === 'object') {
    if (value instanceof Date) return value;
    const clean: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (child !== undefined) clean[key] = stripUndefined(child);
    }
    return clean as T;
  }
  return value;
}
