// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadBlob, printPdf, safeName, slug } from "./pdfUtils";

const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };

beforeEach(() => {
	vi.useFakeTimers();
	URL.createObjectURL = vi.fn(() => "blob:file");
	URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	URL.createObjectURL = original.create;
	URL.revokeObjectURL = original.revoke;
	document.body.replaceChildren();
});

describe("file names", () => {
	it("keeps the capitals of a person's name, and none of a team's", () => {
		expect(safeName("João Sá Costa")).toBe("Joao_Sa_Costa");
		expect(slug("Iniciação A")).toBe("iniciacao-a");
	});
});

describe("downloadBlob", () => {
	it("saves the file under its name and leaves no link behind", () => {
		const names: string[] = [];
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			names.push(`${this.isConnected} ${this.download} ${this.href}`);
		});

		downloadBlob(new Blob(["x"]), "recibo.pdf");

		expect(names).toEqual(["true recibo.pdf blob:file"]);
		expect(document.querySelector("a")).toBeNull();
	});

	it("keeps the file for a minute, for the phones that read it after the click", () => {
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
		downloadBlob(new Blob(["x"]), "recibo.pdf");

		vi.advanceTimersByTime(59_000);
		expect(URL.revokeObjectURL).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1_000);
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:file");
	});
});

describe("printPdf", () => {
	const loadFrame = (print: () => void) => {
		printPdf(new Blob(["x"]));
		const frame = document.querySelector("iframe") as HTMLIFrameElement;
		Object.defineProperty(frame, "contentWindow", { value: { focus: vi.fn(), print } });
		frame.onload?.(new Event("load"));
	};

	it("prints the PDF in a hidden frame", () => {
		const print = vi.fn();
		loadFrame(print);
		expect(print).toHaveBeenCalledTimes(1);
	});

	it("opens the PDF where a framed one can't be printed", () => {
		const open = vi.spyOn(window, "open").mockReturnValue(null);
		loadFrame(() => {
			throw new Error("not allowed");
		});
		expect(open).toHaveBeenCalledWith("blob:file", "_blank");
	});
});
