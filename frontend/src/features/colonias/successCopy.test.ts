import { describe, expect, it } from "vitest";
import { successCopy } from "./ColoniasEnrollmentPage";

describe("Colónias successCopy", () => {
	it("tells a family on the waiting list that the child waits, with nothing to pay", () => {
		const copy = successCopy(true);
		expect(copy.title).toBe("Inscrição em lista de espera");
		expect(copy.subtitle).toContain("nada a pagar");
	});

	it("tells a family with a place that it is booked", () => {
		expect(successCopy(false).title).toBe("Inscrição efetuada!");
	});
});
