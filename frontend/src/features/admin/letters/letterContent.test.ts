import { describe, expect, it } from "vitest";
import { letterFileName } from "@/api/letters";
import { detectFields, EMPTY_CONTENT } from "./letterContent";

describe("detectFields", () => {
	it("finds blanks in order, keeps known ones and drops unused ones", () => {
		const fields = detectFields({
			...EMPTY_CONTENT,
			subject: "Pedido {{ modalidade }}",
			bodyHtml: "<p>{{data_evento}} {{modalidade}}</p>",
			fields: [
				{ key: "data_evento", label: "Data do evento", type: "DATE" },
				{ key: "antigo", label: "Antigo", type: "TEXT" },
			],
		});

		expect(fields).toEqual([
			{ key: "modalidade", label: "Modalidade", type: "TEXT" },
			{ key: "data_evento", label: "Data do evento", type: "DATE" },
		]);
	});
});

describe("letterFileName", () => {
	it("names the PDF after the subject and date, ASCII only", () => {
		expect(letterFileName("Pedido de cedência: pavilhão!", "2026-11-12")).toBe(
			"pedido-de-cedencia-pavilhao-2026-11-12.pdf",
		);
		expect(letterFileName(null, "2026-11-12")).toBe("oficio-2026-11-12.pdf");
	});
});
