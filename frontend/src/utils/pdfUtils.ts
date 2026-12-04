// pdf-lib is loaded only when a PDF is built, so the pages that merely link to one stay light.

export function triggerDownload(bytes: Uint8Array, filename: string) {
	const blob = new Blob([bytes.buffer as ArrayBuffer], {
		type: filename.endsWith(".zip") ? "application/zip" : "application/pdf",
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	a.click();
	URL.revokeObjectURL(url);
}

export function safeName(name: string) {
	return name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_-]/g, "");
}

export async function mergeAndPrint(
	dataList: unknown[],
	fillFn: (data: unknown) => Promise<Uint8Array>,
): Promise<void> {
	const merged = await (await import("pdf-lib")).PDFDocument.create();
	for (const data of dataList) {
		const bytes = await fillFn(data);
		const src = await (await import("pdf-lib")).PDFDocument.load(bytes);
		const pages = await merged.copyPages(src, src.getPageIndices());
		for (const page of pages) merged.addPage(page);
	}
	const mergedBytes = await merged.save();
	const blob = new Blob([mergedBytes.buffer as ArrayBuffer], { type: "application/pdf" });
	const url = URL.createObjectURL(blob);
	const iframe = document.createElement("iframe");
	iframe.style.display = "none";
	iframe.src = url;
	document.body.appendChild(iframe);
	iframe.onload = () => {
		iframe.contentWindow?.print();
		setTimeout(() => {
			iframe.remove();
			URL.revokeObjectURL(url);
		}, 2000);
	};
}

/** Downloads a PDF/blob under the given filename. */
export function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	// Firefox only follows a link that is in the document.
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

/** Opens the browser print dialog for a PDF blob via a hidden iframe. */
export function printPdfBlob(blob: Blob): void {
	const url = URL.createObjectURL(blob);
	const iframe = document.createElement("iframe");
	iframe.style.display = "none";
	iframe.src = url;
	document.body.appendChild(iframe);
	iframe.onload = () => {
		iframe.contentWindow?.focus();
		iframe.contentWindow?.print();
		setTimeout(() => {
			iframe.remove();
			URL.revokeObjectURL(url);
		}, 2000);
	};
}
