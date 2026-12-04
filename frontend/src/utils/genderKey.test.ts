import { describe, expect, it } from "vitest";
import { t } from "@/i18n";
import { genderKey } from "./genderKey";

describe("genderKey", () => {
	it.each([
		["M", "Aluno das Caldinhas", "Filho de educador(a) do Colégio"],
		["F", "Aluna das Caldinhas", "Filha de educador(a) do Colégio"],
		["", "Aluno/a das Caldinhas", "Filho/a de educador(a) do Colégio"],
	])("words the labels for %j", (gender, student, child) => {
		const g = genderKey(gender);

		expect(t(`gendered.${g}.caldinhasStudent`)).toBe(student);
		expect(t(`gendered.${g}.educatorChild`)).toBe(child);
	});
});
