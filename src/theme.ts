import { useColorScheme } from 'react-native';

/**
 * "The time card." The app is something you open for five seconds at the
 * start and end of a shift, like punching a card in the rack by the door:
 * plain card stock, black ink, the times printed in a mono face, and one
 * stamp of vermilion on the thing to do.
 *
 * One accent, stamp vermilion, and it means "do this": the Clock in
 * button, the one main button on a screen, and the bar for today. Picked
 * choices are solid ink. Job colors are data (a dot, a bar), never
 * decoration. Dark follows the system: the card turns to a night shift
 * board, near-black with warm ink, and the vermilion lifts.
 */
export interface Theme {
  /** The card stock: the screen background. */
  bg: string;
  /** A card: grouped rows, sheets. */
  card: string;
  /** Inputs and quiet wells. */
  well: string;
  /** One step up: pressed rows, segment tracks, bar tracks. */
  raised: string;
  ink: string;
  inkSoft: string;
  inkFaint: string;
  /** Hairlines, the ruled lines of the card. */
  rule: string;
  /** The 1 px edge of a card. */
  edge: string;
  /** The one accent: Clock in, the main button, today. */
  accent: string;
  onAccent: string;
  /** Picked and the running clock's button: solid ink. */
  picked: string;
  onPicked: string;
  /** The PDF page: white in both themes, as it prints. */
  paper: string;
  scrim: string;
  isDark: boolean;
}

export const lightTheme: Theme = {
  bg: '#F4F1EA',
  card: '#FFFDF8',
  well: '#F8F5EE',
  raised: '#E8E3D8',
  ink: '#16130F',
  inkSoft: '#4E4840',
  inkFaint: '#6E665C',
  rule: '#DDD7CB',
  edge: 'rgba(22, 19, 15, 0.12)',
  accent: '#C2361B',
  onAccent: '#FFFFFF',
  picked: '#16130F',
  onPicked: '#FFFDF8',
  paper: '#FFFFFF',
  scrim: 'rgba(18, 14, 10, 0.45)',
  isDark: false,
};

export const darkTheme: Theme = {
  bg: '#12100D',
  card: '#1C1915',
  well: '#171411',
  raised: '#2A2620',
  ink: '#F3EEE4',
  inkSoft: '#BDB4A6',
  inkFaint: '#8E8578',
  rule: '#332E27',
  edge: 'rgba(255, 248, 235, 0.09)',
  accent: '#FF7452',
  onAccent: '#1E0904',
  picked: '#F3EEE4',
  onPicked: '#12100D',
  paper: '#FFFFFF',
  scrim: 'rgba(0, 0, 0, 0.6)',
  isDark: true,
};

/** Follows the system: light unless the phone is in dark mode. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? darkTheme : lightTheme;
}

/**
 * Corners: cards are cut like card stock, a small round on the corners;
 * the Clock button is the same shape, only larger. No pills.
 */
export const radius = { card: 14, small: 10, button: 16, punch: 28 };

/** The spacing scale. Every margin, padding and gap is one of these. */
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };

/**
 * DM Mono Plain Zero (DM Mono, SIL OFL, with a plain zero since build 2:
 * the slashed zero read as another character in 8:00 and $0.00; built by
 * store/plainzero.py): every figure, every time and every label is the same
 * width, like a time clock's print, so a running clock never jitters and
 * columns line up. Sentences and titles are the system font, which follows
 * Dynamic Type.
 */
export const fonts = {
  mono: 'TS-Mono',
  monoMedium: 'TS-MonoMedium',
};

/**
 * One type scale:
 *  - clock 64: the running time
 *  - big 40: a total on its own (hours this week)
 *  - title 30: screen titles and onboarding lines (system, heavy)
 *  - figure 22: a number in a card
 *  - body 17, strong 17: rows, fields, text (system)
 *  - small 14: secondary lines
 *  - label 12: spaced capitals over a group (mono)
 *  - button 18: buttons (system, bold)
 */
export const type = {
  clock: { fontFamily: fonts.monoMedium, fontSize: 64, lineHeight: 72, letterSpacing: -2 },
  big: { fontFamily: fonts.monoMedium, fontSize: 40, lineHeight: 46, letterSpacing: -1 },
  title: { fontSize: 30, lineHeight: 35, fontWeight: '800' as const, letterSpacing: -0.5 },
  figure: { fontFamily: fonts.monoMedium, fontSize: 22, lineHeight: 27 },
  body: { fontSize: 17, lineHeight: 23 },
  strong: { fontSize: 17, lineHeight: 23, fontWeight: '600' as const },
  small: { fontSize: 14, lineHeight: 19 },
  label: { fontFamily: fonts.monoMedium, fontSize: 12, lineHeight: 15, letterSpacing: 1, textTransform: 'uppercase' as const },
  button: { fontSize: 18, lineHeight: 22, fontWeight: '700' as const },
};

/** Numbers in a line of text: the mono face. */
export const mono = { fontFamily: fonts.mono };
export const monoMedium = { fontFamily: fonts.monoMedium };

/** Every control is at least this tall. */
export const TOUCH = 48;
/** The main button is this tall. */
export const ACTION = 56;

/** UI font files for useFonts in App.tsx. The PDF preview uses the same names. */
export const UI_FONT_FILES = {
  [fonts.mono]: require('../assets/fonts/DMMonoPlainZero-Regular.ttf'),
  [fonts.monoMedium]: require('../assets/fonts/DMMonoPlainZero-Medium.ttf'),
};
