import { useTheme as useAppTheme } from "@/components/theme-provider";

import { ThemeProviderContext } from "./theme-context";

/**
 * Hands the admin the app's theme, so the admin's toggle and the rest of ruedi agree.
 * (The kit's own provider kept a second, separate setting.)
 *
 * @internal
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useAppTheme();
  return (
    <ThemeProviderContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeProviderContext.Provider>
  );
}
