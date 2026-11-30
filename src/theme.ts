import type { TextStyle } from 'react-native';

export const colors = {
  bg: '#09090B',
  surface: '#141418',
  surface2: '#1C1C22',
  surface3: '#26262E',
  stroke: 'rgba(255,255,255,0.07)',
  strokeStrong: 'rgba(255,255,255,0.14)',
  text: '#FAFAFA',
  textSoft: 'rgba(250,250,250,0.72)',
  muted: '#8A8A96',
  accent: '#FF5A5F',
  accent2: '#FF9A5A',
  violet: '#8B5CF6',
  success: '#34D399',
  warning: '#FBBF24',
  danger: '#F43F5E',
  glass: 'rgba(28,28,34,0.72)',
};

/** Brand gradient, used for primary actions and highlights. */
export const gradients = {
  brand: ['#FF5A5F', '#FF8A5B'] as const,
  sunset: ['#FF5A5F', '#C2417A', '#6D3BD6'] as const,
  night: ['#1E1B3A', '#0F0F16'] as const,
  ice: ['#38BDF8', '#818CF8'] as const,
  scrim: ['transparent', 'rgba(0,0,0,0.75)'] as const,
};

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  black: 'Inter_800ExtraBold',
};

export const type = {
  display: { fontFamily: fonts.black, fontSize: 34, letterSpacing: -1, color: colors.text } as TextStyle,
  title: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.6, color: colors.text } as TextStyle,
  headline: { fontFamily: fonts.semibold, fontSize: 17, letterSpacing: -0.2, color: colors.text } as TextStyle,
  body: { fontFamily: fonts.regular, fontSize: 15, color: colors.text, lineHeight: 21 } as TextStyle,
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.muted } as TextStyle,
  caption: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted } as TextStyle,
  overline: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.2, color: colors.muted, textTransform: 'uppercase' } as TextStyle,
};

export const MOODS = [
  { value: 1, emoji: '😞', label: 'Rough', color: '#6366F1' },
  { value: 2, emoji: '😕', label: 'Meh', color: '#A78BFA' },
  { value: 3, emoji: '🙂', label: 'Okay', color: '#FBBF24' },
  { value: 4, emoji: '😄', label: 'Good', color: '#FB923C' },
  { value: 5, emoji: '🤩', label: 'Great', color: '#FF5A5F' },
] as const;

export const moodFor = (value: number | null | undefined) => MOODS.find((m) => m.value === value);

export const radius = { sm: 12, md: 18, lg: 24, xl: 32, pill: 999 };

/** Height reserved at the bottom of tab screens for the floating tab bar. */
export const TAB_BAR_SPACE = 110;
