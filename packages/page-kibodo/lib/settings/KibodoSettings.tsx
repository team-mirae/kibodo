import { KeyboardProvider } from "@keybr/keyboard";
import { applyTheme, toTheme } from "@keybr/kibodo-ui";
import { SettingsContext, useSettings } from "@keybr/settings";
import { type ReactNode, useEffect, useMemo } from "react";
import { kibodoProps, normalizeSettings } from "./props.ts";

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
  const theme = toTheme(settings.get(kibodoProps.theme));
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);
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
