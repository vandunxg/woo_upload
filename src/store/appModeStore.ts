import { create } from "zustand";
import { persist } from "zustand/middleware";

// "create": post new products from pasted JSON + image.
// "edit": paste a product link, fetch it and update only what changed.
export type AppMode = "create" | "edit";

type AppModeState = {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
};

export const useAppModeStore = create<AppModeState>()(
  persist(
    (set) => ({
      mode: "create",
      setMode: (mode) => set({ mode }),
    }),
    { name: "app-mode" },
  ),
);
