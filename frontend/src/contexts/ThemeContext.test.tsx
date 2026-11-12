import { act, cleanup, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./ThemeContext";

function systemPrefers(dark: boolean) {
	window.matchMedia = vi.fn().mockImplementation((query: string) => ({
		matches: dark && query.includes("dark"),
		media: query,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	}));
}

beforeEach(() => {
	localStorage.clear();
	document.documentElement.classList.remove("dark");
	systemPrefers(false);
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
	<ThemeProvider>{children}</ThemeProvider>
);

describe("ThemeProvider", () => {
	it("makes the page dark while a protected layout is on, and leaves the public site light after", () => {
		localStorage.setItem("adcca-theme", "dark");

		const { unmount } = render(<ThemeProvider>page</ThemeProvider>);
		expect(document.documentElement.classList.contains("dark")).toBe(true);

		// Leaving the protected pages, for the public site
		unmount();
		expect(document.documentElement.classList.contains("dark")).toBe(false);
	});

	it("does not follow a dark system on its own outside the provider", () => {
		systemPrefers(true);
		render(<p>public site</p>);

		expect(document.documentElement.classList.contains("dark")).toBe(false);
	});

	it("keeps the choice in localStorage, and drops it for the system theme", () => {
		const { result } = renderHook(() => useTheme(), { wrapper });

		act(() => result.current.setTheme("dark"));
		expect(localStorage.getItem("adcca-theme")).toBe("dark");
		expect(document.documentElement.classList.contains("dark")).toBe(true);

		act(() => result.current.setTheme("light"));
		expect(localStorage.getItem("adcca-theme")).toBe("light");
		expect(document.documentElement.classList.contains("dark")).toBe(false);

		act(() => result.current.setTheme("system"));
		expect(localStorage.getItem("adcca-theme")).toBeNull();
	});

	it("comes back with the stored choice", () => {
		localStorage.setItem("adcca-theme", "dark");

		const { result } = renderHook(() => useTheme(), { wrapper });

		expect(result.current.theme).toBe("dark");
		expect(result.current.resolvedTheme).toBe("dark");
	});

	it("still renders when storage is blocked", () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new Error("blocked");
		});
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
			throw new Error("blocked");
		});

		const { result } = renderHook(() => useTheme(), { wrapper });
		act(() => result.current.setTheme("dark"));

		expect(result.current.resolvedTheme).toBe("dark");
	});
});
