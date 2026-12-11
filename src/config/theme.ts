export const theme = {
  colors: {
    // Backgrounds
    background: '#F8FAFC',       // Clean, crisp light slate base
    surface: '#FFFFFF',          // Pure white card surfaces
    surfaceMuted: '#F1F5F9',     // Slate 100 for tags, inputs, secondary buttons
    surfaceSubtle: '#F8FAFC',    // Subtle inset containers
    surfaceHover: '#F8FAFC',

    // Borders & Dividers
    border: '#E2E8F0',           // Crisp hairline border
    borderSubtle: '#F1F5F9',     // Inset borders
    borderActive: '#4F46E5',     // Selected / focused state
    
    // Typography
    textPrimary: '#0F172A',      // Slate 900 - high contrast, crisp
    textSecondary: '#475569',    // Slate 600 - legible secondary text
    textMuted: '#94A3B8',        // Slate 400 - captions & placeholders
    textInverse: '#FFFFFF',      // Pure white text on accents

    // Brand & Primary
    primary: '#4F46E5',          // Modern Indigo
    primaryHover: '#4338CA',
    primaryDark: '#4338CA',      // Darker Indigo for text on light tints
    primaryLight: '#EEF2FF',     // Light soft tint for pills & badges
    primaryBorder: '#C7D2FE',
    primaryText: '#4338CA',

    // Semantic States
    success: '#059669',          // Emerald
    successLight: '#ECFDF5',
    successText: '#047857',
    successBorder: '#A7F3D0',

    warning: '#D97706',          // Amber
    warningLight: '#FFFBEB',
    warningText: '#B45309',
    warningBorder: '#FDE68A',

    danger: '#DC2626',           // Red
    dangerLight: '#FEF2F2',
    dangerText: '#B91C1C',
    dangerBorder: '#FECACA',

    info: '#0284C7',             // Sky
    infoLight: '#F0F9FF',
    infoText: '#0369A1',
    infoBorder: '#BAE6FD',

    // Hero / Dark Elements
    heroDark: '#1E1B4B',         // Deep Indigo 950
    heroBorder: '#312E81',
  },
  shadows: {
    card: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    hero: {
      shadowColor: '#1E1B4B',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 14,
      elevation: 4,
    },
    modal: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: -3 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 8,
    },
  },
  radius: {
    xs: 4,
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
    full: 9999,
  },
};
