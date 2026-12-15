// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { EnrollmentPersistedState } from "@/hooks/useEnrollmentPersistence";
import {
	type SnapshotSetters,
	type SnapshotValues,
	useEnrollmentSnapshots,
} from "./useEnrollmentSnapshots";

function createValues(overrides: Partial<SnapshotValues> = {}): SnapshotValues {
	return {
		step: "athlete",
		athleteForm: {
			name: "João",
			birthDate: "2015-01-01",
			gender: "M",
			schoolYear: "ANO_4",
			nif: "",
			cc: "",
			ccValidity: "",
			idDocumentType: "CITIZEN_CARD",
			address: "",
			zipCode: "",
			city: "",
			phone: "",
			height: "",
			weight: "",
			isCaldinhasStudent: null,
		},
		parentName: "Ana",
		parentEmail: "ana@test.com",
		parentPhone: "912345678",
		parentNif: "",
		parentCc: "",
		parentCcValidity: "",
		parentIdDocumentType: "CITIZEN_CARD",
		parentRelation: "mae",
		parentWhatsApp: true,
		selections: [{ sport: "Futsal", level: "PETIZES" }],
		hasSibling: true,
		siblingName: "Maria",
		isCoachChild: false,
		consentCancel: true,
		consentData: true,
		consentImage: false,
		observations: "Test",
		...overrides,
	};
}

function createSetters(): SnapshotSetters {
	return {
		validSteps: ["type", "athlete", "parent", "activities", "extra", "summary"],
		setStep: vi.fn(),
		setAthleteForm: vi.fn(),
		setParentName: vi.fn(),
		setParentEmail: vi.fn(),
		setParentPhone: vi.fn(),
		setParentNif: vi.fn(),
		setParentCc: vi.fn(),
		setParentCcValidity: vi.fn(),
		setParentIdDocumentType: vi.fn(),
		setParentRelation: vi.fn(),
		setParentWhatsApp: vi.fn(),
		setSelections: vi.fn(),
		setHasSibling: vi.fn(),
		setSiblingName: vi.fn(),
		setIsCoachChild: vi.fn(),
		setConsentCancel: vi.fn(),
		setConsentData: vi.fn(),
		setConsentImage: vi.fn(),
		setObservations: vi.fn(),
	};
}

describe("useEnrollmentSnapshots", () => {
	describe("getSnapshot", () => {
		it("should produce a snapshot matching the current values", () => {
			// Given
			const values = createValues();
			const setters = createSetters();
			const { result } = renderHook(() => useEnrollmentSnapshots(values, setters));

			// When
			const snapshot = result.current.getSnapshot();

			// Then
			expect(snapshot.step).toBe("athlete");
			expect(snapshot.athlete).toEqual(values.athleteForm);
			expect(snapshot.parent.name).toBe("Ana");
			expect(snapshot.parent.email).toBe("ana@test.com");
			expect(snapshot.selections).toEqual([{ sport: "Futsal", level: "PETIZES" }]);
			expect(snapshot.hasSibling).toBe(true);
			expect(snapshot.siblingName).toBe("Maria");
			expect(snapshot.observations).toBe("Test");
		});
	});

	describe("restoreSnapshot", () => {
		it("should restore all fields from a complete snapshot", () => {
			// Given
			const values = createValues();
			const setters = createSetters();
			const { result } = renderHook(() => useEnrollmentSnapshots(values, setters));

			const savedSnapshot = {
				step: "activities",
				athlete: values.athleteForm,
				parent: {
					name: "Maria",
					email: "maria@test.com",
					phone: "961234567",
					nif: "987654321",
					cc: "123456789012",
					ccValidity: "2030-01-01",
					relation: "pai",
					whatsApp: false as boolean | null,
				},
				selections: [{ sport: "Voleibol", level: "INICIADOS" }],
				hasSibling: false as boolean | null,
				siblingName: "",
				isCoachChild: true as boolean | null,
				consentCancel: true,
				consentData: true,
				consentImage: true,
				observations: "Restored",
			};

			// When
			result.current.restoreSnapshot(savedSnapshot);

			// Then
			expect(setters.setStep).toHaveBeenCalledWith("activities");
			expect(setters.setAthleteForm).toHaveBeenCalledWith(values.athleteForm);
			expect(setters.setParentName).toHaveBeenCalledWith("Maria");
			expect(setters.setParentEmail).toHaveBeenCalledWith("maria@test.com");
			expect(setters.setParentNif).toHaveBeenCalledWith("987654321");
			expect(setters.setSelections).toHaveBeenCalledWith([
				{ sport: "Voleibol", level: "INICIADOS" },
			]);
			expect(setters.setHasSibling).toHaveBeenCalledWith(false);
			expect(setters.setIsCoachChild).toHaveBeenCalledWith(true);
			expect(setters.setObservations).toHaveBeenCalledWith("Restored");
		});

		it("should not call setStep if step is not in validSteps", () => {
			// Given
			const values = createValues();
			const setters = createSetters();
			const { result } = renderHook(() => useEnrollmentSnapshots(values, setters));

			// When
			result.current.restoreSnapshot({
				step: "invalid_step",
			} as unknown as EnrollmentPersistedState);

			// Then
			expect(setters.setStep).not.toHaveBeenCalled();
		});

		it("should not restore undefined fields", () => {
			// Given
			const values = createValues();
			const setters = createSetters();
			const { result } = renderHook(() => useEnrollmentSnapshots(values, setters));

			// When — partial snapshot with no parent data
			result.current.restoreSnapshot({
				step: "athlete",
			} as unknown as EnrollmentPersistedState);

			// Then
			expect(setters.setStep).toHaveBeenCalledWith("athlete");
			expect(setters.setParentName).not.toHaveBeenCalled();
			expect(setters.setSelections).not.toHaveBeenCalled();
			expect(setters.setHasSibling).not.toHaveBeenCalled();
		});

		it("should handle hasSibling=false correctly (not skip it)", () => {
			// Given
			const values = createValues();
			const setters = createSetters();
			const { result } = renderHook(() => useEnrollmentSnapshots(values, setters));

			// When
			result.current.restoreSnapshot({
				hasSibling: false,
			} as unknown as EnrollmentPersistedState);

			// Then — false !== undefined, so it should be restored
			expect(setters.setHasSibling).toHaveBeenCalledWith(false);
		});
	});
});
