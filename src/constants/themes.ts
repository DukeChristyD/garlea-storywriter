import { ThemeMode } from '../types/story';

export interface ThemeDefinition {
  id: ThemeMode;
  name: string;
  tagline: string;
  isDark: boolean;
  swatches: {
    canvas: string;
    surface: string;
    sidebar: string;
    accent: string;
  };
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'light',
    name: 'Crisp Paper',
    tagline: 'Clean daylight studio',
    isDark: false,
    swatches: {
      canvas: '#f8f9fa',
      surface: '#ffffff',
      sidebar: '#eef1f5',
      accent: '#f59e0b',
    },
  },
  {
    id: 'sepia',
    name: 'Warm Parchment',
    tagline: 'Soft literary paper',
    isDark: false,
    swatches: {
      canvas: '#f3ebd7',
      surface: '#fbf6ea',
      sidebar: '#e8dec5',
      accent: '#d97706',
    },
  },
  {
    id: 'sage',
    name: 'Botanical Mist',
    tagline: 'Calm sage & ivory',
    isDark: false,
    swatches: {
      canvas: '#edf3ef',
      surface: '#f8fbf9',
      sidebar: '#e1ebe4',
      accent: '#10b981',
    },
  },
  {
    id: 'dark',
    name: 'Obsidian Ink',
    tagline: 'Classic studio dark',
    isDark: true,
    swatches: {
      canvas: '#17181b',
      surface: '#202124',
      sidebar: '#131417',
      accent: '#f59e0b',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight Indigo',
    tagline: 'Deep starry navy',
    isDark: true,
    swatches: {
      canvas: '#0d1221',
      surface: '#141b30',
      sidebar: '#090d18',
      accent: '#818cf8',
    },
  },
  {
    id: 'nord',
    name: 'Nord Frost',
    tagline: 'Arctic slate calm',
    isDark: true,
    swatches: {
      canvas: '#242933',
      surface: '#2e3440',
      sidebar: '#1e222a',
      accent: '#88c0d0',
    },
  },
  {
    id: 'forest',
    name: 'Deep Pine',
    tagline: 'Late-night cabin',
    isDark: true,
    swatches: {
      canvas: '#0f1a16',
      surface: '#16241f',
      sidebar: '#0b1410',
      accent: '#34d399',
    },
  },
  {
    id: 'plum',
    name: 'Velvet Dusk',
    tagline: 'Twilight amethyst',
    isDark: true,
    swatches: {
      canvas: '#18121f',
      surface: '#22192b',
      sidebar: '#120d17',
      accent: '#e879f9',
    },
  },
];

export function getThemeDefinition(themeId?: string): ThemeDefinition {
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}

export function isDarkTheme(themeId?: string): boolean {
  return getThemeDefinition(themeId).isDark;
}
