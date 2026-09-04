import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

type ThemePreference = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
	theme: ThemePreference;
	resolvedTheme: ResolvedTheme;
	setTheme: (t: ThemePreference) => void;
}

const STORAGE_KEY = "adcca-theme";

const ThemeContext = createContext<ThemeContextValue>({
	theme: "system",
	resolvedTheme: "light",
	setTheme: () => {},
});

function getSystemTheme(): ResolvedTheme {
	if (typeof window === "undefined") return "light";
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredPreference(): ThemePreference {
	if (typeof window === "undefined") return "system";
	const stored = localStorage.getItem(STORAGE_KEY);
	if (stored === "light" || stored === "dark") return stored;
	return "system";
}

function resolve(pref: ThemePreference): ResolvedTheme {
	return pref === "system" ? getSystemTheme() : pref;
}

export function ThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
	// Read synchronously to avoid FOUC
	const [theme, setThemeState] = useState<ThemePreference>(readStoredPreference);
	const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => resolve(theme));

	const setTheme = useCallback((next: ThemePreference) => {
		setThemeState(next);
		if (next === "system") {
			localStorage.removeItem(STORAGE_KEY);
		} else {
			localStorage.setItem(STORAGE_KEY, next);
		}
	}, []);

	// Resolve theme when preference changes
	useEffect(() => {
		setResolvedTheme(resolve(theme));
	}, [theme]);

	// Listen for OS preference changes when in "system" mode
	useEffect(() => {
		const mql = window.matchMedia("(prefers-color-scheme: dark)");
		function handler() {
			setThemeState((current) => {
				if (current === "system") {
					setResolvedTheme(mql.matches ? "dark" : "light");
				}
				return current;
			});
		}
		mql.addEventListener("change", handler);
		return () => mql.removeEventListener("change", handler);
	}, []);

	// Apply/remove .dark class on the root <html> element so it also covers
	// portaled content (e.g. Radix dialogs mounted at the end of <body>).
	useEffect(() => {
		const el = document.documentElement;
		if (resolvedTheme === "dark") {
			el.classList.add("dark");
		} else {
			el.classList.remove("dark");
		}
	}, [resolvedTheme]);

	return (
		<ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
			{children}
		</ThemeContext.Provider>
	);
}

export function useTheme(): ThemeContextValue {
	return useContext(ThemeContext);
}
