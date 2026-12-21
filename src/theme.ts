import { ref, watch } from 'vue';
import { load, save } from './storage';

export type ThemeChoice = 'system' | 'light' | 'dark';
export const themeChoices: Array<{ id: ThemeChoice; label: string }> = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export const asThemeChoice = (value: unknown): ThemeChoice => (value === 'light' || value === 'dark' ? value : 'system');
export const resolveTheme = (choice: ThemeChoice, systemDark: boolean): 'light' | 'dark' =>
  (choice === 'system' ? (systemDark ? 'dark' : 'light') : choice);

export const themeChoice = ref<ThemeChoice>(asThemeChoice(load<unknown>('theme', 'system')));

/** index.html sets the first theme before anything is drawn. This keeps it in step with later changes. */
export function startTheme() {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const theme = resolveTheme(themeChoice.value, system.matches);
    document.documentElement.dataset.theme = theme;
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = theme === 'dark' ? '#15171b' : '#ffffff';
  };
  system.addEventListener('change', apply);
  watch(themeChoice, (choice) => {
    save('theme', choice);
    apply();
  });
  apply();
}
