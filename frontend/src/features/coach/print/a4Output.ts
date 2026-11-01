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

export function canShareFiles(): boolean {
	const probe = new File([], "x.pdf", { type: "application/pdf" });
	return typeof navigator.canShare === "function" && navigator.canShare({ files: [probe] });
}

/** Hands the PDF to the phone's share sheet. */
export async function sharePdf(blob: Blob, name: string) {
	const file = new File([blob], name, { type: "application/pdf" });
	await navigator.share({ files: [file] });
}
