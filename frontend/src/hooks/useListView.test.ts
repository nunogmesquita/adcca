// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useListView } from "./useListView";

beforeEach(() => {
	localStorage.clear();
});

describe("useListView", () => {
	it("starts on the table", () => {
		const { result } = renderHook(() => useListView("athletes"));

		expect(result.current[0]).toBe("table");
	});

	it("remembers the chosen view for the same list", () => {
		const first = renderHook(() => useListView("athletes"));
		act(() => first.result.current[1]("photos"));
		expect(first.result.current[0]).toBe("photos");

		const again = renderHook(() => useListView("athletes"));
		expect(again.result.current[0]).toBe("photos");
	});

	it("keeps each list's choice apart", () => {
		const athletes = renderHook(() => useListView("athletes"));
		act(() => athletes.result.current[1]("photos"));

		const coaches = renderHook(() => useListView("coaches"));
		expect(coaches.result.current[0]).toBe("table");
	});
});
