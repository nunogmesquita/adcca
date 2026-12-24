/** A name as part of a file name: "Infantis A" becomes "infantis-a". */
export const slug = (value: string) =>
	value
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

export function downloadPdf(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = name;
	link.click();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Prints the PDF itself, so the page is exact A4 on every device. */
export function printPdf(blob: Blob) {
	const url = URL.createObjectURL(blob);
	const frame = document.createElement("iframe");
	frame.style.display = "none";
	frame.src = url;
	frame.onload = () => {
		try {
			frame.contentWindow?.print();
		} catch {
			// Some phones can't print a framed PDF: open it, and print from there.
			window.open(url, "_blank");
		}
	};
	document.body.append(frame);
	setTimeout(() => {
		frame.remove();
		URL.revokeObjectURL(url);
	}, 120_000);
}
