import { describe, expect, it } from "vitest";
import { documentFileProblem, MAX_DOCUMENT_MB } from "./documentFile";

const file = (type: string, bytes = 10) => new File([new Uint8Array(bytes)], "x", { type });

describe("documentFileProblem", () => {
	it.each(["image/jpeg", "image/png", "application/pdf"])("accepts %s", (type) => {
		expect(documentFileProblem(file(type))).toBeNull();
	});

	it("refuses other types", () => {
		expect(documentFileProblem(file("application/zip"))).toContain(
			"Tipo de ficheiro não suportado",
		);
		expect(documentFileProblem(file(""))).not.toBeNull();
	});

	it("accepts a file of exactly the limit and refuses one byte more", () => {
		const limit = MAX_DOCUMENT_MB * 1024 * 1024;

		expect(documentFileProblem(file("application/pdf", limit))).toBeNull();
		expect(documentFileProblem(file("application/pdf", limit + 1))).toContain(
			String(MAX_DOCUMENT_MB),
		);
	});
});
