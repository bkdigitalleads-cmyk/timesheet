import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

/**
 * The app's own glyphs, drawn on a 24 grid with square-ish ends like a
 * stamped mark. No icon pack. Tabs: clock (a punch clock face), week (a
 * card with seven bars), calc (a time card with a sum line), settings
 * (three sliders).
 */
export type GlyphName =
  | 'clock'
  | 'week'
  | 'calc'
  | 'settings'
  | 'close'
  | 'back'
  | 'check'
  | 'plus'
  | 'chevron'
  | 'left'
  | 'right'
  | 'share'
  | 'print'
  | 'file'
  | 'sheet'
  | 'lock'
  | 'star'
  | 'undo'
  | 'trash'
  | 'calendar'
  | 'job'
  | 'pause'
  | 'overtime'
  | 'pen'
  | 'person';

const PATHS: Record<GlyphName, string[]> = {
  clock: ['M12 4a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17z', 'M12 8v4.5l3 2', 'M9.5 2h5'],
  week: ['M3.5 5h17v15h-17z', 'M7 16.5v-4', 'M10.3 16.5v-6', 'M13.7 16.5v-5', 'M17 16.5v-2'],
  calc: ['M5.5 3h13v18h-13z', 'M8.5 7h7', 'M8.5 10.5h7', 'M8.5 14h7', 'M8.5 17.5h4', 'M14.5 17.5h1'],
  settings: ['M4 7h16', 'M4 12h16', 'M4 17h16', 'M8.5 5v4', 'M15 10v4', 'M10.5 15v4'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  back: ['M15 5l-7 7 7 7'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  plus: ['M12 5v14', 'M5 12h14'],
  chevron: ['M9 5l7 7-7 7'],
  left: ['M14.5 6l-6 6 6 6'],
  right: ['M9.5 6l6 6-6 6'],
  share: ['M12 3.5v11', 'M7.5 8L12 3.5 16.5 8', 'M5 12.5v7h14v-7'],
  print: ['M7 9V3.5h10V9', 'M7 17H4.5V9h15v8H17', 'M7 14h10v6.5H7z'],
  file: ['M6 3.5h8l4 4v13H6z', 'M14 3.5v4h4', 'M9 12.5h6', 'M9 16h6'],
  sheet: ['M4 4.5h16v15H4z', 'M4 9.5h16', 'M4 14.5h16', 'M10 4.5v15'],
  lock: ['M6 10.5h12v10H6z', 'M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3'],
  star: ['M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z'],
  undo: ['M9 8.5L4.5 13 9 17.5', 'M4.5 13h10a5 5 0 0 0 0-10h-3'],
  trash: ['M4.5 6.5h15', 'M9.5 6.5v-3h5v3', 'M6.5 6.5l1 14h9l1-14'],
  calendar: ['M4.5 6h15v14h-15z', 'M4.5 10h15', 'M8.5 3.5v4', 'M15.5 3.5v4'],
  job: ['M3.5 8h17v11.5h-17z', 'M9 8V5h6v3', 'M3.5 13h17'],
  pause: ['M5 9h11v5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14z', 'M16 10.5h1.5a2 2 0 0 1 0 4H16', 'M8 3.5v3', 'M12 3.5v3'],
  overtime: ['M12 4a8.5 8.5 0 1 0 8.5 8.5', 'M12 8v4.5l3 2', 'M17 3v5', 'M14.5 5.5h5'],
  pen: ['M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z', 'M13.5 7l3 3'],
  person: ['M12 4a3.8 3.8 0 1 0 0 7.6a3.8 3.8 0 1 0 0-7.6z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
};

export default function Glyph({ name, size = 24, color, weight = 2 }: { name: GlyphName; size?: number; color: string; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {PATHS[name].map((d, i) => (
        <Path key={i} d={d} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {name === 'clock' ? <Circle cx={12} cy={12.5} r={1.1} fill={color} /> : null}
    </Svg>
  );
}

export const GLYPHS = Object.keys(PATHS) as GlyphName[];
