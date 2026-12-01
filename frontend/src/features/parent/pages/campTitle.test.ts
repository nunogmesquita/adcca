import { describe, expect, it } from "vitest";
import { campTitle } from "./ParentCampsPage";

describe("campTitle", () => {
	it("doesn't repeat the camp when the edition's name says it", () => {
		expect(campTitle("Férias Desportivas", "Férias Desportivas - Natal 2026")).toBe(
			"Férias Desportivas - Natal 2026",
		);
		expect(campTitle("Colónias", "colonias de verão")).toBe("colonias de verão");
	});

	it("names the camp when the edition's name doesn't", () => {
		expect(campTitle("Colónias", "Semana 1")).toBe("Colónias, Semana 1");
	});
});
