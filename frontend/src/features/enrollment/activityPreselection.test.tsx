import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import {
	enrollmentLink,
	useForwardPreselection,
	usePreselectedActivity,
} from "./activityPreselection";

function wrapper(path: string) {
	return ({ children }: { children: ReactNode }) => (
		<MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
	);
}

describe("activity preselection", () => {
	it("builds a link that names the sport and level", () => {
		expect(enrollmentLink({ sport: "Dança Criativa", level: "GROOVE" })).toBe(
			"/inscricoes?modalidade=Dan%C3%A7a+Criativa&escalao=GROOVE",
		);
	});

	it("reads the chosen activity back, and forwards it to the next page", () => {
		const path = enrollmentLink({ sport: "Futsal", level: "BENJAMINS" });
		const chosen = renderHook(() => usePreselectedActivity(), { wrapper: wrapper(path) });
		expect(chosen.result.current).toEqual({ sport: "Futsal", level: "BENJAMINS" });

		const forward = renderHook(() => useForwardPreselection(), { wrapper: wrapper(path) });
		expect(forward.result.current("/inscricoes/novo")).toBe(
			"/inscricoes/novo?modalidade=Futsal&escalao=BENJAMINS",
		);
	});

	it("is null without both values", () => {
		const { result } = renderHook(() => usePreselectedActivity(), {
			wrapper: wrapper("/inscricoes?modalidade=Futsal"),
		});
		expect(result.current).toBeNull();
	});
});
