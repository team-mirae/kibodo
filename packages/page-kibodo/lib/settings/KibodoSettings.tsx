import { KeyboardProvider } from "@keybr/keyboard";
import { SettingsContext, useSettings } from "@keybr/settings";
import { type ReactNode, useMemo } from "react";
import { normalizeSettings } from "./props.ts";

/**
 * Provides the settings pinned to what kibodo supports, and the keyboard
 * they select, to everything below.
 */
export function KibodoSettings({
  children,
}: {
  readonly children?: ReactNode;
}): ReactNode {
  const { settings, updateSettings } = useSettings();
  const value = useMemo(
    () => ({ settings: normalizeSettings(settings), updateSettings }),
    [settings, updateSettings],
  );
  return (
    <SettingsContext.Provider value={value}>
      <KeyboardProvider>{children}</KeyboardProvider>
    </SettingsContext.Provider>
  );
}
