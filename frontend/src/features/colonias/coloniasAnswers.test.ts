import { describe, expect, it } from "vitest";
import { EMPTY_COLONIAS_ANSWERS, successCopy, toColoniasRequest } from "./coloniasAnswers";

describe("Colónias answers", () => {
	it("sends the school year only when it was chosen", () => {
		expect(toColoniasRequest(EMPTY_COLONIAS_ANSWERS).schoolYear).toBeUndefined();
		expect(toColoniasRequest({ ...EMPTY_COLONIAS_ANSWERS, schoolYear: "ANO_4" }).schoolYear).toBe(
			"ANO_4",
		);
	});

	it("tells a family on the waiting list that the child waits, with nothing to pay", () => {
		const copy = successCopy({ waitlisted: true });
		expect(copy.title).toBe("Inscrição em lista de espera");
		expect(copy.subtitle).toContain("nada a pagar");
	});

	it("tells a family with a place that it is booked", () => {
		expect(successCopy({ waitlisted: false }).title).toBe("Inscrição efetuada!");
	});
});
