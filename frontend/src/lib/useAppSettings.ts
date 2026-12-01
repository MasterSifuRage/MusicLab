import { useEffect, useState } from "react";
import { getSettings, type AppSettings } from "./session";

/** Live view of the saved settings; updates when Settings are saved (`musiclab-settings` event). */
export function useAppSettings(): AppSettings {
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  useEffect(() => {
    const sync = () => setSettings(getSettings());
    window.addEventListener("musiclab-settings", sync);
    return () => window.removeEventListener("musiclab-settings", sync);
  }, []);
  return settings;
}
