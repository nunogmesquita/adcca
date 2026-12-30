import { describe, expect, it } from "vitest";
import { enrolledAthlete } from "./activityFixtures";
import { buildMailtoBcc, parentEmailRecipients } from "./emailParents";

describe("parentEmailRecipients", () => {
	it("includes only ACTIVE, non-suspended parents", () => {
		const result = parentEmailRecipients([
			enrolledAthlete({ athleteId: "1", parentEmail: "active@x.pt" }),
			enrolledAthlete({ athleteId: "2", parentEmail: "wait@x.pt", enrollmentStatus: "WAITLISTED" }),
			enrolledAthlete({ athleteId: "3", parentEmail: "susp@x.pt", suspended: true }),
		]);
		expect(result).toEqual(["active@x.pt"]);
	});

	it("deduplicates siblings sharing one parent email (case-insensitive)", () => {
		const result = parentEmailRecipients([
			enrolledAthlete({ athleteId: "1", parentEmail: "mum@x.pt" }),
			enrolledAthlete({ athleteId: "2", parentEmail: "MUM@x.pt" }),
			enrolledAthlete({ athleteId: "3", parentEmail: "dad@x.pt" }),
		]);
		expect(result).toEqual(["mum@x.pt", "dad@x.pt"]);
	});

	it("skips blank emails", () => {
		const result = parentEmailRecipients([
			enrolledAthlete({ athleteId: "1", parentEmail: "  " }),
			enrolledAthlete({ athleteId: "2", parentEmail: "ok@x.pt" }),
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
