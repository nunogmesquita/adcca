import { ageAt } from "./dateUtils";
import { mergeAndPrint, safeName, triggerDownload } from "./pdfUtils";

export interface ExameMedicoData {
	athleteName: string;
	birthDate: string; // ISO: YYYY-MM-DD
	cc?: string | null;
	address?: string | null;
	zipCode?: string | null;
	city?: string | null;
	phone?: string | null;
	parentPhone?: string | null;
	/** Modalidade, e.g. "Futsal". */
	sport?: string | null;
	/** Escalão, e.g. "Iniciados". */
	level?: string | null;
}

export function isEligibleForExameMedico(birthDate: string): boolean {
	return ageAt(birthDate) >= 6;
}

export async function fillExameMedico(data: ExameMedicoData): Promise<Uint8Array> {
	const response = await fetch("/docs/exame_medico.pdf");
	const pdfBytes = await response.arrayBuffer();
	const pdfDoc = await (await import("pdf-lib")).PDFDocument.load(pdfBytes);
	const form = pdfDoc.getForm();

	const setText = (name: string, value: string | null | undefined) => {
		if (!value) return;
		try {
			const field = form.getTextField(name);
			field.setText(value);
		} catch {
			// field not found — ignore
		}
	};

	const [year, month, day] = data.birthDate.split("-");

	setText("nome", data.athleteName);
	setText("datanasc", `${day}/${month}/${year}`);
	setText("cc", data.cc ?? "");
	setText("morada", data.address ?? "");
	setText("cpostal", data.zipCode ?? "");
	setText("localidade", data.city ?? "");
	setText("telemovel", data.phone ?? data.parentPhone ?? "");
	setText("modalidade", data.sport);
	setText("escalao", data.level);

	// Pre-fill today's date in the data field
	const today = new Date();
	const dd = String(today.getDate()).padStart(2, "0");
	const mm = String(today.getMonth() + 1).padStart(2, "0");
	const yyyy = today.getFullYear();
	setText("data", `${dd}/${mm}/${yyyy}`);

	return pdfDoc.save();
}

export async function downloadExameMedico(data: ExameMedicoData, filename?: string): Promise<void> {
	const pdfBytes = await fillExameMedico(data);
	triggerDownload(pdfBytes, filename ?? `exame_medico_${safeName(data.athleteName)}.pdf`);
}

export async function printExameMedico(data: ExameMedicoData): Promise<void> {
	await printExameMedicoBulk([data]);
}

export async function printExameMedicoBulk(dataList: ExameMedicoData[]): Promise<void> {
	await mergeAndPrint(dataList, (data) => fillExameMedico(data as ExameMedicoData));
}

export async function downloadExameMedicoZip(
	entries: { data: ExameMedicoData; filename: string }[],
	zipName = "exame_medico.zip",
): Promise<void> {
	const files: Record<string, Uint8Array> = {};
	for (const entry of entries) {
		files[entry.filename] = await fillExameMedico(entry.data);
	}
	const { zipSync } = await import("fflate");
	const zipped = zipSync(files);
	triggerDownload(zipped, zipName);
}
