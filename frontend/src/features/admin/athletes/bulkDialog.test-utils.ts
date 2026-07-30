import { vi } from "vitest";

// ─── Shared mocks ────────────────────────────────────────────────────────────

export const mockNavigate = vi.fn();
export const mockFetchAthleteById = vi.fn();
export const mockFetchAthletes = vi.fn();

// ─── Fixtures ────────────────────────────────────────────────────────────────

export interface ListItemOverrides {
	id: string;
	name: string;
	birthDate?: string;
	futsalLevel?: string | null;
	activeSports?: string[];
}

export function makeListItem(overrides: ListItemOverrides) {
	return {
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: null,
		phone: null,
		isCaldinhasStudent: false,
		parentName: "Parent",
		parentEmail: "parent@email.com",
		enrollmentCount: 1,
		siblingCount: 0,
		futsalLevel: null,
		activeSports: [],
		totalMonthlyFee: null,
		...overrides,
	};
}

export function makeDetail(id: string, name: string) {
	return {
		id,
		name,
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: null,
		phone: null,
		nif: null,
		cc: null,
		ccValidity: null,
		niss: null,
		healthNumber: null,
		address: null,
		zipCode: null,
		city: null,
		height: null,
		weight: null,
		isCaldinhasStudent: false,
		parent: {
			id: "p1",
			name: "Parent Name",
			email: "parent@email.com",
			phone: null,
			nif: null,
			cc: null,
			relation: "PAI",
			whatsAppConsent: false,
		},
		siblings: [],
		enrollmentHistory: [],
		documents: [],
		photoUrl: null,
		createdAt: "2024-01-01T00:00:00",
	};
}
