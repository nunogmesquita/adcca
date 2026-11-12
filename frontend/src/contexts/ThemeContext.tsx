import type { ReactNode } from "react";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useState,
} from "react";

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

// Storage access throws when the browser blocks it (privacy settings, some embedded contexts).
// The theme is a nicety: fall back to the system theme rather than fail to render the site.
function readStoredPreference(): ThemePreference {
	if (typeof window === "undefined") return "system";
	try {
		const stored = localStorage.getItem(STORAGE_KEY);
		if (stored === "light" || stored === "dark") return stored;
	} catch {
		// Storage unavailable.
	}
	return "system";
}

function storePreference(pref: ThemePreference) {
	try {
		if (pref === "system") localStorage.removeItem(STORAGE_KEY);
		else localStorage.setItem(STORAGE_KEY, pref);
	} catch {
		// Storage unavailable: the choice lasts for this page only.
	}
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
		storePreference(next);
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

	// Apply the .dark class on the root <html> element so it also covers portaled content (e.g. Radix
	// dialogs mounted at the end of <body>). The theme belongs to the protected pages that mount this
	// provider: leaving them takes the class off again, so the public site is never dark.
	useLayoutEffect(() => {
		const el = document.documentElement;
		el.classList.toggle("dark", resolvedTheme === "dark");
		return () => el.classList.remove("dark");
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
