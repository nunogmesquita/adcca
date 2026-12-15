import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fillModelo2 } from "./fillModelo2";

const PDF = readFileSync(resolve(__dirname, "../../public/docs/modelo2.pdf"));

afterEach(() => vi.unstubAllGlobals());

async function filled(data: Parameters<typeof fillModelo2>[0]) {
	vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ arrayBuffer: async () => PDF }));
	const form = (await PDFDocument.load(await fillModelo2(data))).getForm();
	return (name: string) => form.getTextField(name).getText() ?? "";
}

const base = {
	athleteName: "Tomás Ferreira",
	birthDate: "2015-03-02",
	gender: "M",
	parentName: "Ana Ferreira",
	parentEmail: "ana@example.com",
	parentRelation: "MAE",
};

describe("fillModelo2", () => {
	it("writes the athlete's document code beside its number", async () => {
		const field = await filled({ ...base, cc: "P4821937", idDocumentType: "PASSPORT" });
		expect(field("Text Field 40126")).toBe("PAS");
		expect(field("Text Field 40127")).toBe("P4821937");
	});

	it("codes a residence permit as TR and a citizen card as NIC", async () => {
		expect(
			(await filled({ ...base, cc: "R0583921", idDocumentType: "RESIDENCE_PERMIT" }))(
				"Text Field 40126",
			),
		).toBe("TR");
		expect((await filled({ ...base, cc: "12345678 9ZZ1" }))("Text Field 40126")).toBe("NIC");
	});
});
