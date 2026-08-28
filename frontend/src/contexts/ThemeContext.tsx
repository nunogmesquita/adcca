import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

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
	const wrapperRef = useRef<HTMLDivElement>(null);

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

	// Apply/remove .dark class on wrapper
	useEffect(() => {
		const el = wrapperRef.current;
		if (!el) return;
		if (resolvedTheme === "dark") {
			el.classList.add("dark");
		} else {
			el.classList.remove("dark");
		}
	}, [resolvedTheme]);

	return (
		<ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
			<div ref={wrapperRef} className="contents">
				{children}
			</div>
		</ThemeContext.Provider>
	);
}

export function useTheme(): ThemeContextValue {
	return useContext(ThemeContext);
}
