/**
 * Moving around the app, handed down from App.tsx: the tabs, screens
 * pushed over them, and the shift editor sheet.
 */
import { createContext, useContext } from 'react';
import type { Shift } from './shifts';
import type { DayKey } from './time';
import type { Period } from './periods';
import type { Tab } from './ui/TabBar';

export type Over = { name: 'jobs' } | { name: 'period' } | { name: 'overtime' } | { name: 'export'; period: Period | null; jobId: string | null };

export interface Nav {
  setTab: (t: Tab) => void;
  push: (o: Over) => void;
  pop: () => void;
  /** Opens the shift editor: an existing shift, or a new one on `day`. */
  openShift: (s: Shift | null, day?: DayKey) => void;
}

export const NavContext = createContext<Nav>({ setTab: () => {}, push: () => {}, pop: () => {}, openShift: () => {} });

export function useNav(): Nav {
  return useContext(NavContext);
}
