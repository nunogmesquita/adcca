import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Gender } from "@/api/coaches";
import type { ParentListItem } from "@/api/parents";
import { COACH_HIDDEN_PARENT_FIELDS, parentsConfig, renderParentCell } from "./parents.config";

const parent = {
	id: "par-1",
	name: "Ana Ferreira",
	deletedAt: null,
} as ParentListItem;

function renderName(genders: Map<string, Gender | null>) {
	render(renderParentCell(parent, "name", genders));
}

describe("renderParentCell name badge", () => {
	afterEach(cleanup);

	it("says Treinador for a male coach", () => {
		renderName(new Map([["par-1", "M"]]));
		expect(screen.getByText("Treinador")).toBeInTheDocument();
	});

	it("says Treinadora for a female coach", () => {
		renderName(new Map([["par-1", "F"]]));
		expect(screen.getByText("Treinadora")).toBeInTheDocument();
	});

	it("says Treinador(a) while the gender is not set", () => {
		renderName(new Map([["par-1", null]]));
		expect(screen.getByText("Treinador(a)")).toBeInTheDocument();
	});

	it("shows no badge for a parent who is not a coach", () => {
		renderName(new Map());
		expect(screen.queryByText(/Treinador/)).toBeNull();
	});
});

describe("parents export", () => {
	it("offers the rest of the record and has a value for every column", async () => {
		const { parentsConfig } = await import("./parents.config");
		const row = parentsConfig.exportMapper({
			...parent,
			email: "ana@test.com",
			phone: null,
			nif: "123456789",
			relation: "MAE",
			whatsAppConsent: true,
			athleteCount: 1,
			athleteNames: ["Tiago"],
			totalMonthlyFee: null,
			isCoachChild: true,
		});
		for (const { key } of parentsConfig.exportColumns ?? []) expect(row).toHaveProperty(key);
		expect(row).toMatchObject({ nif: "123456789", isCoachChild: "Sim" });
		// An EE has no address of their own; it belongs to the athlete.
		const keys = (parentsConfig.exportColumns ?? []).map((c) => c.key);
		expect(keys).not.toContain("address");
		expect(keys).not.toContain("city");
	});

	it("leaves a coach the EE's contacts, athletes and document number only", () => {
		const coachKeys = (parentsConfig.exportColumns ?? [])
			.map((c) => c.key)
			.filter((key) => !COACH_HIDDEN_PARENT_FIELDS.has(key));

		expect(coachKeys).toEqual([
			"name",
			"email",
			"phone",
			"relation",
			"athleteNames",
			"cc",
			"whatsAppConsent",
		]);
	});
});
