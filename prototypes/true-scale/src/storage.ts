/* Choices are kept in this browser only, apart from the live app's own keys. */
const STORE = 'true-scale-prototype';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORE}:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(`${STORE}:${key}`, JSON.stringify(value));
  } catch {
    // Storage can be blocked. The choice then lasts for this visit only.
  }
}
