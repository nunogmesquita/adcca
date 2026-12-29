import { foldText, withoutAccents } from "./foldText";

/** A name as part of a file name, in its own capitals: "João Costa" becomes "Joao_Costa". */
export function safeName(name: string) {
	return withoutAccents(name)
		.replace(/\s+/g, "_")
		.replace(/[^a-zA-Z0-9_-]/g, "");
}

/** A name as part of a file name: "Iniciação A" becomes "iniciacao-a". */
export const slug = (value: string) =>
	foldText(value)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

/** Saves a file under [filename]. */
export function downloadBlob(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	// Firefox only follows a link that is in the document.
	document.body.append(link);
	link.click();
	link.remove();
	// Some phones read the file after the click.
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Prints the PDF itself, so the page is exact on every device. */
export function printPdf(blob: Blob) {
	const url = URL.createObjectURL(blob);
	const frame = document.createElement("iframe");
	frame.style.display = "none";
	frame.src = url;
	frame.onload = () => {
		try {
			frame.contentWindow?.focus();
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
