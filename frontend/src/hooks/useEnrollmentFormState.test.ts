import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useEnrollmentFormState } from "./useEnrollmentFormState";

vi.mock("@/hooks/useActivityGroups", () => ({
	useActivityGroups: () => ({ activities: [], loading: false }),
}));

function setup() {
	return renderHook(() =>
		useEnrollmentFormState({
			schoolYear: "ANO_4",
			athleteName: "Ana Silva",
			birthDate: "2016-05-10",
			onSubmitSuccess: vi.fn(),
		}),
	);
}

describe("useEnrollmentFormState physical declaration", () => {
	it("is asked for futsal and volleyball only", () => {
		const { result } = setup();
		expect(result.current.showPhysicalConsent).toBe(false);

		act(() => result.current.setSelections([{ sport: "Futsal", level: "BENJAMINS" }]));
		expect(result.current.showPhysicalConsent).toBe(true);

		act(() => result.current.setSelections([{ sport: "Voleibol", level: "INFANTIS" }]));
		expect(result.current.showPhysicalConsent).toBe(true);

		act(() => result.current.setSelections([{ sport: "Natação", level: "A" }]));
		expect(result.current.showPhysicalConsent).toBe(false);
	});

	it("drops a ticked declaration once no chosen sport needs it", () => {
		const { result } = setup();
		act(() => result.current.setSelections([{ sport: "Futsal", level: "BENJAMINS" }]));
		act(() => result.current.setConsentPhysical(true));
		expect(result.current.consentPhysical).toBe(true);

		act(() => result.current.setSelections([{ sport: "Natação", level: "A" }]));

		expect(result.current.consentPhysical).toBe(false);
	});

	it("drops a restored declaration when the restored sports do not need it", () => {
		const { result } = setup();
		act(() => result.current.setConsentPhysical(true));

		expect(result.current.consentPhysical).toBe(false);
	});
});
