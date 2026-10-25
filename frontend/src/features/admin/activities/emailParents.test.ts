import { describe, expect, it } from "vitest";
import type { ActivityEnrolledAthlete } from "@/api/activities.ts";
import { buildMailtoBcc, parentEmailRecipients } from "./emailParents.ts";

function athlete(overrides: Partial<ActivityEnrolledAthlete>): ActivityEnrolledAthlete {
	return {
		athleteId: overrides.athleteId ?? "a1",
		athleteName: "Atleta",
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: "ANO_4",
		parentName: "Encarregado",
		parentEmail: "parent@example.com",
		enrollmentId: "e1",
		enrollmentStatus: "ACTIVE",
		suspended: false,
		archived: false,
		...overrides,
	};
}

describe("parentEmailRecipients", () => {
	it("includes only ACTIVE, non-suspended parents", () => {
		const result = parentEmailRecipients([
			athlete({ athleteId: "1", parentEmail: "active@x.pt" }),
			athlete({ athleteId: "2", parentEmail: "wait@x.pt", enrollmentStatus: "WAITLISTED" }),
			athlete({ athleteId: "3", parentEmail: "susp@x.pt", suspended: true }),
		]);
		expect(result).toEqual(["active@x.pt"]);
	});

	it("deduplicates siblings sharing one parent email (case-insensitive)", () => {
		const result = parentEmailRecipients([
			athlete({ athleteId: "1", parentEmail: "mum@x.pt" }),
			athlete({ athleteId: "2", parentEmail: "MUM@x.pt" }),
			athlete({ athleteId: "3", parentEmail: "dad@x.pt" }),
		]);
		expect(result).toEqual(["mum@x.pt", "dad@x.pt"]);
	});

	it("skips blank emails", () => {
		const result = parentEmailRecipients([
			athlete({ athleteId: "1", parentEmail: "  " }),
			athlete({ athleteId: "2", parentEmail: "ok@x.pt" }),
		]);
		expect(result).toEqual(["ok@x.pt"]);
	});
});

describe("buildMailtoBcc", () => {
	it("returns null with no recipients", () => {
		expect(buildMailtoBcc([], "Sub")).toBeNull();
	});

	it("builds a bcc mailto with encoded subject", () => {
		const url = buildMailtoBcc(["a@x.pt", "b@x.pt"], "Futsal — Iniciados");
		expect(url).toContain("mailto:?");
		expect(url).toContain("bcc=a%40x.pt%2Cb%40x.pt");
		expect(url).toContain("subject=Futsal");
		expect(url).not.toContain("+");
	});
});
