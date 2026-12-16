export type Theme = 'dark' | 'light' | 'system';

export function applyTheme(t: Theme) {
  const light = t === 'light' || (t === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f3f1f8' : '#15121f');
}
