import { describe, expect, it, vi } from "vitest";
import { toFieldErrorItems } from "./enrollmentFieldErrors";

describe("toFieldErrorItems", () => {
	it("labels a field and links it to the step that owns it", () => {
		const goToStep = vi.fn();
		const item = toFieldErrorItems({ "athlete.birthDate": "deve ser no passado" }, goToStep)[0]!;
		expect(item.label).toBe("Data de nascimento");
		expect(item.message).toBe("deve ser no passado");
		item.onFix?.();
		expect(goToStep).toHaveBeenCalledWith("activities");
	});

	it("sends parent fields to the parent step", () => {
		const goToStep = vi.fn();
		const item = toFieldErrorItems({ "parent.email": "inválido" }, goToStep)[0]!;
		item.onFix?.();
		expect(goToStep).toHaveBeenCalledWith("parent");
	});

	it("treats indexed selection errors as activities", () => {
		const goToStep = vi.fn();
		const item = toFieldErrorItems({ "selections[0].level": "obrigatório" }, goToStep)[0]!;
		expect(item.label).toBe("Atividades");
		item.onFix?.();
		expect(goToStep).toHaveBeenCalledWith("activities");
	});

	it("keeps unknown fields visible without a link", () => {
		const item = toFieldErrorItems({ mystery: "x" }, vi.fn())[0]!;
		expect(item.label).toBe("mystery");
		expect(item.onFix).toBeUndefined();
	});
});
