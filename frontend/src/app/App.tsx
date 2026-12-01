import { useEffect } from "react";
import { RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { router } from "./routes";
import { useAuthStore } from "../store/authStore";
import { useThemeStore } from "../store/themeStore";
import { MusicLabLogo } from "./components/MusicLabLogo";

export default function App() {
  const init = useAuthStore((s) => s.init);
  const initialized = useAuthStore((s) => s.initialized);
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    init();
  }, [init]);

  if (!initialized) {
    return (
      <div className="min-h-screen bg-ml-canvas flex items-center justify-center">
        <div className="flex items-center gap-2.5">
          <MusicLabLogo size={28} />
          <span className="text-ml-fg-muted text-sm font-medium">Loading MusicLab…</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <RouterProvider router={router} />
      <Toaster theme={theme} position="bottom-right" richColors closeButton />
    </>
  );
}
