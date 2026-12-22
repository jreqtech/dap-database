export interface LastVerified {
  date: string;
  source: string;
}

function isHttpUrl(value: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** Reads the last_verified pair. Throws on a bad pair, so a wrong date stops the build instead of reaching the site. */
export function parseLastVerified(dateValue: string, sourceValue: string, player: string, today = new Date()): LastVerified {
  const date = dateValue.trim();
  const source = sourceValue.trim();
  if (!date && !source) return { date: '', source: '' };
  if (!date) throw new Error(`${player}: last_verified_source needs a last_verified date.`);

  const parsed = new Date(`${date}T00:00:00Z`);
  const isRealDay = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
  if (!isRealDay) throw new Error(`${player}: last_verified must be a real date in YYYY-MM-DD form, got "${date}".`);
  if (parsed > today) throw new Error(`${player}: last_verified is in the future (${date}).`);
  if (!isHttpUrl(source)) throw new Error(`${player}: last_verified needs a last_verified_source URL.`);
  return { date, source };
}
