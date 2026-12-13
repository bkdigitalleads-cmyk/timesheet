import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState as RNAppState, Keyboard, StyleSheet, Text, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme, space, type } from './theme';
import { useApp } from './state';
import { useData } from './data';
import { lockApplies, lockInUse, NO_PHONE_LOCK_NOTE } from './gates';
import Glyph from './ui/Glyph';
import { Main, ModalCover } from './ui/Kit';

const LockCtx = createContext<{ locked: boolean; unlock: () => void; why: string | null }>({ locked: false, unlock: () => {}, why: null });

/**
 * The Face ID lock (Pro), from Attend's LockGate: when on, the app is
 * covered on launch and each time it comes back from the background. The
 * app stays mounted underneath, so a half-typed shift is still there
 * after unlocking. If Pro ends the lock stops, so nobody is locked out of
 * their own hours. For the same reason, a phone with no passcode and no
 * Face ID opens Timesheet without the lock and says so once a launch; the
 * setting stays, so the lock returns when the phone has one again.
 */
export default function LockGate({ children }: { children: React.ReactNode }) {
  const { isPro, ready, say } = useApp();
  const data = useData();
  const on = lockInUse(isPro, data.prefs.lock);
  const [locked, setLocked] = useState(on);
  const busy = useRef(false);
  const wasBackground = useRef(false);
  // Build 2: a try that fails says so under the button, so a tap never ends in nothing. A cancel needs no words.
  const [why, setWhy] = useState<string | null>(null);
  const noted = useRef(false);

  // The phone has no passcode and no Face ID: open without the lock, and say so once this launch. The setting is not touched.
  const openWithoutLock = useCallback(() => {
    setWhy(null);
    setLocked(false);
    if (!noted.current) {
      noted.current = true;
      say(NO_PHONE_LOCK_NOTE);
    }
  }, [say]);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setWhy(null);
    try {
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Open Timesheet' });
      if (res.success) setLocked(false);
      else if (res.error === 'not_enrolled' || res.error === 'passcode_not_set' || res.error === 'not_available') {
        if ((await phoneHasLock()) === false) openWithoutLock();
        else setWhy('Face ID did not open Timesheet. Open the iPhone with its passcode, then try again.');
      }
      else if (res.error === 'lockout') setWhy('Face ID is locked for now. Open the iPhone with its passcode, then try again.');
      else if (!/cancel/.test(res.error ?? '')) setWhy('Face ID did not open Timesheet. Try again.');
    } catch {
      setWhy('Face ID did not open Timesheet. Try again.');
    } finally {
      busy.current = false;
    }
  }, [openWithoutLock]);

  // Before asking Face ID: a phone that cannot answer the lock opens without it.
  const guard = useCallback(async () => {
    if (!lockApplies(isPro, data.prefs.lock, await phoneHasLock())) return openWithoutLock();
    unlock();
  }, [isPro, data.prefs.lock, unlock, openWithoutLock]);

  useEffect(() => {
    if (!ready || !data.loaded) return;
    setLocked(on);
    if (on) guard();
    // Only when the setting itself changes or the app becomes ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, data.loaded, data.prefs.lock, isPro]);

  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'background') {
        wasBackground.current = true;
        if (on) {
          Keyboard.dismiss();
          setLocked(true);
        }
      } else if (s === 'active' && wasBackground.current) {
        wasBackground.current = false;
        if (on) guard();
      }
    });
    return () => sub.remove();
  }, [on, guard]);

  const isLocked = on && locked;
  return (
    <LockCtx.Provider value={{ locked: isLocked, unlock, why }}>
      <ModalCover.Provider value={LockOverlay}>
      <View style={{ flex: 1 }} accessibilityElementsHidden={isLocked} importantForAccessibility={isLocked ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      </ModalCover.Provider>
      <LockOverlay />
    </LockCtx.Provider>
  );
}

/** True when the phone has a passcode or Face ID, false when it has neither, null when it did not say. */
async function phoneHasLock(): Promise<boolean | null> {
  try {
    return (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return null;
  }
}

export function useLocked(): boolean {
  return useContext(LockCtx).locked;
}

/** The unlock screen. Drawn over the root view, and by each Modal that shows hours (iOS puts Modals above the root). */
export function LockOverlay() {
  const theme = useTheme();
  const { locked, unlock, why } = useContext(LockCtx);
  if (!locked) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.box, { backgroundColor: theme.bg }]} accessibilityViewIsModal>
      <Glyph name="lock" size={44} color={theme.ink} weight={2} />
      <Text style={[type.title, { color: theme.ink, textAlign: 'center' }]}>Timesheet is locked.</Text>
      <Text style={[type.body, { color: theme.inkSoft, textAlign: 'center' }]}>Your hours are behind Face ID.</Text>
      <View style={{ alignSelf: 'stretch', marginTop: space.l }}>
        <Main theme={theme} label="Open with Face ID" onPress={unlock} />
      </View>
      {why ? (
        <Text style={[type.body, { color: theme.ink, textAlign: 'center' }]} accessibilityLiveRegion="polite">
          {why}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.m, zIndex: 1000 },
});
