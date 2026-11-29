import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

export const PRESET_THEMES = {
  // --- Standard / Basic Themes ---
  pure_dark: {
    name: 'Dark',
    mode: 'dark',
    bgPrimary: '#000000',
    bgSecondary: '#0d0d0d',
    accentColor: '#3b82f6',
    cardBg: '#171717',
    textColor: '#ffffff',
    borderColor: 'rgba(255, 255, 255, 0.15)'
  },
  pure_light: {
    name: 'Light',
    mode: 'light',
    bgPrimary: '#ffffff',
    bgSecondary: '#f3f4f6',
    accentColor: '#2563eb',
    cardBg: '#ffffff',
    textColor: '#0f172a',
    borderColor: 'rgba(0, 0, 0, 0.1)'
  },
  slate_gray: {
    name: 'Gray',
    mode: 'dark',
    bgPrimary: '#1e293b',
    bgSecondary: '#334155',
    accentColor: '#38bdf8',
    cardBg: '#475569',
    textColor: '#f8fafc',
    borderColor: 'rgba(255, 255, 255, 0.15)'
  },
  cocoa: {
    name: 'Cocoa Brown',
    mode: 'dark',
    bgPrimary: '#160f0b',
    bgSecondary: '#241711',
    accentColor: '#c8875b',
    cardBg: '#332219',
    textColor: '#fff7f0',
    borderColor: 'rgba(200, 135, 91, 0.28)'
  },

  // --- Orange & Amber (برتقالي) ---
  amber_sunset: {
    name: 'Sunset Orange',
    mode: 'dark',
    bgPrimary: '#1a0c03',
    bgSecondary: '#2b1607',
    accentColor: '#ff7700',
    cardBg: '#3b1f0b',
    textColor: '#ffffff',
    borderColor: 'rgba(255, 119, 0, 0.25)'
  },
  orange_light: {
    name: 'Peach Sunrise',
    mode: 'light',
    bgPrimary: '#fff7ed',
    bgSecondary: '#ffedd5',
    accentColor: '#ea580c',
    cardBg: '#ffffff',
    textColor: '#1a1a1a',
    borderColor: 'rgba(234, 88, 12, 0.2)'
  },

  // --- Yellow & Gold (أصفر) ---
  golden_glow: {
    name: 'Cyber Yellow',
    mode: 'dark',
    bgPrimary: '#141204',
    bgSecondary: '#242008',
    accentColor: '#eab308',
    cardBg: '#332d0c',
    textColor: '#ffffff',
    borderColor: 'rgba(234, 179, 8, 0.25)'
  },
  sunshine_light: {
    name: 'Sunshine',
    mode: 'light',
    bgPrimary: '#fefce8',
    bgSecondary: '#fef9c3',
    accentColor: '#ca8a04',
    cardBg: '#ffffff',
    textColor: '#1a1a1a',
    borderColor: 'rgba(202, 138, 4, 0.2)'
  },

  // --- Purple & Violet (بنفسجي) ---
  purple_royal: {
    name: 'Royal Purple',
    mode: 'dark',
    bgPrimary: '#0f0814',
    bgSecondary: '#190e24',
    accentColor: '#a855f7',
    cardBg: '#251536',
    textColor: '#ffffff',
    borderColor: 'rgba(168, 85, 247, 0.25)'
  },

  // --- Mix 1 (Pink / Fuchsia) ---
  pinkie_pie: {
    name: 'Pinkie Pie',
    mode: 'light',
    bgPrimary: '#FFF5F8',
    bgSecondary: '#FFE0EC',
    accentColor: '#F62477',
    cardBg: '#FFFFFF',
    textColor: '#1a1a1a',
    borderColor: 'rgba(246, 36, 119, 0.2)'
  },
  dead_flower: {
    name: 'Dead Flower',
    mode: 'dark',
    bgPrimary: '#1a0812',
    bgSecondary: '#2b0f1e',
    accentColor: '#FF84BA',
    cardBg: '#381428',
    textColor: '#ffffff',
    borderColor: 'rgba(255, 132, 186, 0.2)'
  },

  // --- Mix 2 (Sky Blue) ---
  ocean: {
    name: 'Ocean',
    mode: 'light',
    bgPrimary: '#F4F9FD',
    bgSecondary: '#E3F2FD',
    accentColor: '#0D47A1',
    cardBg: '#FFFFFF',
    textColor: '#1a1a1a',
    borderColor: 'rgba(13, 71, 161, 0.2)'
  },
  night: {
    name: 'Night',
    mode: 'dark',
    bgPrimary: '#050f1a',
    bgSecondary: '#0a1d33',
    accentColor: '#90CAF9',
    cardBg: '#0f294a',
    textColor: '#ffffff',
    borderColor: 'rgba(144, 202, 249, 0.2)'
  },

  // --- Mix 3 (Fire Red) ---
  fire: {
    name: 'Fire',
    mode: 'light',
    bgPrimary: '#FFF5F5',
    bgSecondary: '#FFE5E8',
    accentColor: '#D51C39',
    cardBg: '#FFFFFF',
    textColor: '#1a1a1a',
    borderColor: 'rgba(213, 28, 57, 0.2)'
  },
  camp: {
    name: 'Camp',
    mode: 'dark',
    bgPrimary: '#140307',
    bgSecondary: '#21050c',
    accentColor: '#FF6060',
    cardBg: '#330812',
    textColor: '#ffffff',
    borderColor: 'rgba(255, 96, 96, 0.2)'
  },

  // --- Mix 4 (Natural Green) ---
  forest: {
    name: 'Forest',
    mode: 'dark',
    bgPrimary: '#08140a',
    bgSecondary: '#0f2413',
    accentColor: '#66BB6A',
    cardBg: '#16361c',
    textColor: '#ffffff',
    borderColor: 'rgba(102, 187, 106, 0.2)'
  },
  meadow: {
    name: 'Meadow',
    mode: 'light',
    bgPrimary: '#F2F9F3',
    bgSecondary: '#E8F5E9',
    accentColor: '#1B5E20',
    cardBg: '#FFFFFF',
    textColor: '#1a1a1a',
    borderColor: 'rgba(27, 94, 32, 0.2)'
  },

  // --- Mix 5 (Lime / Mint) ---
  mint_candy: {
    name: 'Mint Candy',
    mode: 'light',
    bgPrimary: '#F4FDF2',
    bgSecondary: '#D8FFC5',
    accentColor: '#66BB6A',
    cardBg: '#FFFFFF',
    textColor: '#1a1a1a',
    borderColor: 'rgba(102, 187, 106, 0.2)'
  },
  shadow_leaf: {
    name: 'Shadow Leaf',
    mode: 'dark',
    bgPrimary: '#0b1409',
    bgSecondary: '#132110',
    accentColor: '#C4F7CA',
    cardBg: '#1c3017',
    textColor: '#ffffff',
    borderColor: 'rgba(196, 247, 202, 0.2)'
  }
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(PRESET_THEMES.pure_dark);
  const [fontSize, setFontSize] = useState('medium');
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem('site_theme');
    const savedFontSize = localStorage.getItem('site_font_size');
    const savedSound = localStorage.getItem('site_sound');

    if (savedTheme) {
      try { setTheme(JSON.parse(savedTheme)); } catch(e) {}
    }
    if (savedFontSize) setFontSize(savedFontSize);
    if (savedSound !== null) setSoundEnabled(savedSound === 'true');
  }, []);

  const changeTheme = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('site_theme', JSON.stringify(newTheme));
  };

  const changeFontSize = (size) => {
    setFontSize(size);
    localStorage.setItem('site_font_size', size);
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      localStorage.setItem('site_sound', (!prev).toString());
      return !prev;
    });
  };

  const getFontSizeClass = () => {
    if (fontSize === 'small') return 'text-xs';
    if (fontSize === 'large') return 'text-lg';
    return 'text-sm';
  };

  return (
    <ThemeContext.Provider value={{ 
      theme, changeTheme, 
      fontSize, changeFontSize, getFontSizeClass,
      soundEnabled, toggleSound, 
      PRESET_THEMES 
    }}>
      <div className={getFontSizeClass()}>{children}</div>
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
