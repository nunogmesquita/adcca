import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { exameMedicoForm } from "./fillExameMedico";

const template = readFileSync(resolve(__dirname, "../../public/docs/exame_medico.pdf"));

describe("exameMedicoForm", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("fills the modalidade and escalão fields", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => ({ arrayBuffer: async () => new Uint8Array(template) })),
		);

		const bytes = await exameMedicoForm.fill({
			athleteName: "Tomás Couto Cardoso",
			birthDate: "2020-09-30",
			sport: "Futsal",
			level: "Petizes",
		});

		const form = (await PDFDocument.load(bytes)).getForm();
		expect(form.getTextField("modalidade").getText()).toBe("Futsal");
		expect(form.getTextField("escalao").getText()).toBe("Petizes");
		expect(form.getTextField("nome").getText()).toBe("Tomás Couto Cardoso");
	});
});
