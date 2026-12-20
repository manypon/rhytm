export type Theme = 'light' | 'dark';
export const THEME_KEY = 'rhytm-theme-v1';
export function readTheme(): Theme {
  try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; }
  catch { return 'light'; }
}
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#080808' : '#f5f5fa');
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content',theme);
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* private WebView: theme stays available in memory */ }
}
