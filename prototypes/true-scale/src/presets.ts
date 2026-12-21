/* Column sets the visitor saves for the table. They live in this browser, next to the built-in ones. */
export interface SavedPreset<Id extends string = string> { name: string; columns: Id[] }
export const MAX_SAVED = 5;
export const MAX_NAME = 20;

const tidy = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function savePreset<Id extends string>(list: Array<SavedPreset<Id>>, name: string, columns: Id[], builtIn: string[]): { list: Array<SavedPreset<Id>>; error: string } {
  const entry = { name: tidy(name), columns: [...columns] };
  if (!entry.name) return { list, error: 'Give the set a name.' };
  if (builtIn.some((item) => same(item, entry.name))) return { list, error: `${entry.name} is a built-in set. Choose another name.` };
  if (list.some((item) => same(item.name, entry.name))) return { list: list.map((item) => (same(item.name, entry.name) ? entry : item)), error: '' };
  if (list.length >= MAX_SAVED) return { list, error: `You can save ${MAX_SAVED} sets. Delete one first.` };
  return { list: [...list, entry], error: '' };
}

export function cleanPresets<Id extends string>(stored: unknown, known: (ids: unknown) => Id[]): Array<SavedPreset<Id>> {
  if (!Array.isArray(stored)) return [];
  const list: Array<SavedPreset<Id>> = [];
  for (const item of stored) {
    const name = typeof item?.name === 'string' ? tidy(item.name) : '';
    const columns = known(item?.columns);
    if (name && columns.length && !list.some((other) => same(other.name, name))) list.push({ name, columns });
  }
  return list.slice(0, MAX_SAVED);
}
