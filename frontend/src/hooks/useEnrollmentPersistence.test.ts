import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	type EnrollmentPersistedState,
	useEnrollmentPersistence,
} from "./useEnrollmentPersistence";

const STORAGE_KEY = "enrollment:test";

function makeSnapshot(overrides?: Partial<EnrollmentPersistedState>): EnrollmentPersistedState {
	return {
		step: "athlete",
		athlete: {
			name: "",
			birthDate: "",
			gender: "",
			schoolYear: "",
			phone: "",
			nif: "",
			cc: "",
			ccValidity: "",
			niss: "",
			healthNumber: "",
			address: "",
			zipCode: "",
			city: "",
			height: "",
			weight: "",
			isCaldinhasStudent: null,
		},
		parent: {
			name: "",
			email: "",
			phone: "",
			nif: "",
			cc: "",
			ccValidity: "",
			relation: "",
			whatsApp: null,
		},
		selections: [],
		hasSibling: null,
		siblingName: "",
		isCoachChild: null,
		consentCancel: false,
		consentData: false,
		consentImage: false,
		consentPhysical: false,
		observations: "",
		...overrides,
	};
}

describe("useEnrollmentPersistence", () => {
	beforeEach(() => {
		sessionStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("hydrates from sessionStorage and calls restoreSnapshot", () => {
		const stored = makeSnapshot({
			step: "parent",
			athlete: {
				name: "João Silva",
				birthDate: "2015-03-10",
				gender: "M",
				schoolYear: "ANO_4",
				phone: "",
				nif: "",
				cc: "",
				ccValidity: "",
				niss: "",
				healthNumber: "",
				address: "",
				zipCode: "",
				city: "",
				height: "",
				weight: "",
				isCaldinhasStudent: null,
			},
		});
		sessionStorage.setItem(STORAGE_KEY, JSON.stringify(stored));

		const restoreSnapshot = vi.fn();
		const getSnapshot = vi.fn(() => makeSnapshot());

		renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		expect(restoreSnapshot).toHaveBeenCalledWith(stored);
	});

	it("does not call restoreSnapshot when sessionStorage is empty", () => {
		const restoreSnapshot = vi.fn();
		const getSnapshot = vi.fn(() => makeSnapshot());

		renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		expect(restoreSnapshot).not.toHaveBeenCalled();
	});

	it("persists snapshot to sessionStorage after debounce", () => {
		const snapshot = makeSnapshot({ step: "activities", observations: "test note" });
		const restoreSnapshot = vi.fn();
		const getSnapshot = vi.fn(() => snapshot);

		renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		act(() => {
			vi.advanceTimersByTime(600);
		});

		const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY)!);
		expect(stored.step).toBe("activities");
		expect(stored.observations).toBe("test note");
	});

	it("clearPersistedState removes from sessionStorage and cancels pending writes", () => {
		const restoreSnapshot = vi.fn();
		const getSnapshot = vi.fn(() => makeSnapshot({ step: "extra" }));

		const { result } = renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		act(() => {
			result.current.clearPersistedState();
		});

		act(() => {
			vi.advanceTimersByTime(600);
		});

		expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
	});

	it("handles corrupted JSON gracefully", () => {
		sessionStorage.setItem(STORAGE_KEY, "invalid json{{{");

		const restoreSnapshot = vi.fn();
		const getSnapshot = vi.fn(() => makeSnapshot());

		renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		expect(restoreSnapshot).not.toHaveBeenCalled();
		expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
	});

	it("returns hydrated=true after initial render", () => {
		const restoreSnapshot = vi.fn();
		const getSnapshot = vi.fn(() => makeSnapshot());

		const { result } = renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		expect(result.current.hydrated).toBe(true);
	});

	it("uses latest getSnapshot for persistence", () => {
		const restoreSnapshot = vi.fn();
		let currentStep = "athlete";
		const getSnapshot = vi.fn(() => makeSnapshot({ step: currentStep }));

		const { rerender } = renderHook(() =>
			useEnrollmentPersistence({
				storageKey: STORAGE_KEY,
				getSnapshot,
				restoreSnapshot,
			}),
		);

		currentStep = "summary";
		rerender();

		act(() => {
			vi.advanceTimersByTime(600);
		});

		const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY)!);
		expect(stored.step).toBe("summary");
	});
});
