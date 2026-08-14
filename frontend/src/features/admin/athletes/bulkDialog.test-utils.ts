import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, vi } from "vitest";

// ─── Documentos dropdown helper ─────────────────────────────────────────────

/** Opens the "Documentos" dropdown and clicks the item matching the given label/regex. */
export async function openDocumentsMenuItem(itemMatcher: string | RegExp) {
	await userEvent.click(screen.getByText("Documentos"));
	await userEvent.click(screen.getByText(itemMatcher));
}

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

// ─── Checkbox helpers ───────────────────────────────────────────────────────

export function athleteCheckboxes() {
	return screen
		.getAllByRole("checkbox")
		.filter((checkbox) => /^Atleta /.exec(checkbox.closest("label")?.textContent ?? ""));
}

export function findAthleteCheckbox(name: string) {
	return athleteCheckboxes().find((checkbox) => checkbox.closest("label")?.textContent === name);
}

export function expectAthleteCheckboxesChecked(checked: boolean) {
	const checkboxes = athleteCheckboxes();
	expect(checkboxes).not.toHaveLength(0);

	for (const checkbox of checkboxes) {
		const isChecked =
			checkbox instanceof HTMLInputElement
				? checkbox.checked
				: checkbox.getAttribute("aria-checked") === "true";
		expect(isChecked).toBe(checked);
	}
}
