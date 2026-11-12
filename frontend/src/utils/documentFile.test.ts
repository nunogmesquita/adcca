import { describe, expect, it } from "vitest";
import { FILE_RULES, type FileKind, fileHint, fileProblem, takesImages } from "./documentFile";

const file = (type: string, bytes = 10) => new File([new Uint8Array(bytes)], "x", { type });

describe("fileProblem", () => {
	it.each<[FileKind, string]>([
		["document", "image/jpeg"],
		["document", "image/png"],
		["document", "application/pdf"],
		["image", "image/webp"],
		["photo", "image/png"],
		["pdf", "application/pdf"],
	])("a %s takes %s", (kind, type) => {
		expect(fileProblem(file(type), kind)).toBeNull();
	});

	it.each<[FileKind, string]>([
		["document", "image/webp"],
		["document", "application/zip"],
		["document", ""],
		["image", "application/pdf"],
		["photo", "image/webp"],
		["pdf", "image/png"],
	])("a %s refuses %s and names what it takes", (kind, type) => {
		expect(fileProblem(file(type), kind)).toMatch(/^Tipo de ficheiro não suportado\. Use /);
	});

	it.each<FileKind>(["document", "image", "photo", "pdf"])(
		"a %s takes exactly its limit and refuses one byte more",
		(kind) => {
			const limit = FILE_RULES[kind].maxMb * 1024 * 1024;
			const type = FILE_RULES[kind].types[0] as string;

			expect(fileProblem(file(type, limit), kind)).toBeNull();
			expect(fileProblem(file(type, limit + 1), kind)).toBe(
				`Ficheiro excede ${FILE_RULES[kind].maxMb} MB.`,
			);
		},
	);
});

describe("fileHint", () => {
	it("names the formats and the limit", () => {
		expect(fileHint("document")).toBe("JPG, PNG ou PDF, até 10 MB.");
		expect(fileHint("pdf")).toBe("PDF, até 25 MB.");
	});
});

describe("takesImages", () => {
	it("is true for every kind but a PDF", () => {
		expect(takesImages("document")).toBe(true);
		expect(takesImages("image")).toBe(true);
		expect(takesImages("photo")).toBe(true);
		expect(takesImages("pdf")).toBe(false);
	});
});
