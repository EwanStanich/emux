export const defaultThemeId = 'graphite';

export const themes = {
  graphite: {
    label: 'Graphite',
    chrome: { background: '#111318', sidebar: '#181b22', border: '#2a2f3a', text: '#d6dae3', muted: '#8a92a3', active: '#262b36', hover: '#1f232c', focus: '#4c8dff' },
    terminal: { background: '#111318', foreground: '#d6dae3', cursor: '#4c8dff', selectionBackground: '#3a4250' },
  },
  slate: {
    label: 'Deep slate',
    chrome: { background: '#0e1420', sidebar: '#131b2a', border: '#22304a', text: '#dbe4f2', muted: '#8494af', active: '#1d2940', hover: '#18223a', focus: '#5f9bff' },
    terminal: { background: '#0e1420', foreground: '#dbe4f2', cursor: '#5f9bff', selectionBackground: '#2a3a58' },
  },
  ember: {
    label: 'Warm charcoal',
    chrome: { background: '#151311', sidebar: '#1c1916', border: '#332d27', text: '#ebe4db', muted: '#a0968a', active: '#2a251f', hover: '#231f1b', focus: '#6fb5a6' },
    terminal: { background: '#151311', foreground: '#ebe4db', cursor: '#6fb5a6', selectionBackground: '#3d362e' },
  },
  black: {
    label: 'True black',
    chrome: { background: '#000000', sidebar: '#0a0a0b', border: '#232326', text: '#e6e6e6', muted: '#8b8b90', active: '#19191c', hover: '#121214', focus: '#7aa7ff' },
    terminal: { background: '#000000', foreground: '#e6e6e6', cursor: '#7aa7ff', selectionBackground: '#2c2c31' },
  },
  daylight: {
    label: 'Daylight',
    chrome: { background: '#fbfbfc', sidebar: '#eef0f3', border: '#d3d8df', text: '#18202c', muted: '#5c6676', active: '#dfe3ea', hover: '#e6e9ee', focus: '#2563eb' },
    terminal: { background: '#fbfbfc', foreground: '#18202c', cursor: '#2563eb', selectionBackground: '#c9d6f2' },
  },
};

export function themeOrDefault(themeId) {
  return themes[themeId] ?? themes[defaultThemeId];
}

export function applyChromeTheme(theme) {
  for (const [tokenName, colour] of Object.entries(theme.chrome)) {
    document.documentElement.style.setProperty(`--${tokenName}`, colour);
  }
}
