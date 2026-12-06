// Theme ids stay the same as before so a colour someone already picked
// keeps working. The actual colours live in globals.css (--accent-*).
export type ColorThemeId = 'teal' | 'violet' | 'ocean' | 'amber' | 'rose';

export interface ThemeConfig {
  id: ColorThemeId;
  label: string;
  swatch: string; // hex used for the little dot in the picker
}

export const COLOR_THEMES: Record<ColorThemeId, ThemeConfig> = {
  teal: { id: 'teal', label: 'Forest', swatch: '#328163' },
  violet: { id: 'violet', label: 'Iris', swatch: '#705ed7' },
  ocean: { id: 'ocean', label: 'Ocean', swatch: '#3574b9' },
  amber: { id: 'amber', label: 'Saffron', swatch: '#c77b1e' },
  rose: { id: 'rose', label: 'Rose', swatch: '#c14b5d' },
};

export const THEME_LIST: ThemeConfig[] = [
  COLOR_THEMES.teal,
  COLOR_THEMES.violet,
  COLOR_THEMES.ocean,
  COLOR_THEMES.amber,
  COLOR_THEMES.rose,
];
