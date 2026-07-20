import { zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";

export interface ExameMedicoData {
	athleteName: string;
	birthDate: string; // ISO: YYYY-MM-DD
	cc?: string | null;
	address?: string | null;
	zipCode?: string | null;
	city?: string | null;
	phone?: string | null;
	parentPhone?: string | null;
	sport?: string | null;
	level?: string | null;
}

export function athleteAgeAtDate(birthDate: string, referenceDate = new Date()): number {
	const parts = birthDate.split("-").map(Number);
	const birth = new Date(parts[0] ?? 0, (parts[1] ?? 1) - 1, parts[2] ?? 1);
	let age = referenceDate.getFullYear() - birth.getFullYear();
	const hasBirthdayPassed =
		referenceDate.getMonth() > birth.getMonth() ||
		(referenceDate.getMonth() === birth.getMonth() && referenceDate.getDate() >= birth.getDate());
	if (!hasBirthdayPassed) age--;
	return age;
}

export function isEligibleForExameMedico(birthDate: string): boolean {
	return athleteAgeAtDate(birthDate) >= 6;
}

export async function fillExameMedico(data: ExameMedicoData): Promise<Uint8Array> {
	const response = await fetch("/exame_medico.pdf");
	const pdfBytes = await response.arrayBuffer();
	const pdfDoc = await PDFDocument.load(pdfBytes);
	const form = pdfDoc.getForm();

	const setText = (name: string, value: string | null | undefined) => {
		if (!value) return;
		try {
			form.getTextField(name).setText(value);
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
	setText("modalidade", data.sport ?? "");
	setText("escalao", data.level ?? "");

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
	const merged = await PDFDocument.create();
	for (const data of dataList) {
		const bytes = await fillExameMedico(data);
		const src = await PDFDocument.load(bytes);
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
			document.body.removeChild(iframe);
			URL.revokeObjectURL(url);
		}, 2000);
	};
}

export async function downloadExameMedicoZip(
	entries: { data: ExameMedicoData; filename: string }[],
	zipName = "exame_medico.zip",
): Promise<void> {
	const files: Record<string, Uint8Array> = {};
	for (const entry of entries) {
		files[entry.filename] = await fillExameMedico(entry.data);
	}
	const zipped = zipSync(files);
	triggerDownload(zipped, zipName);
}

function triggerDownload(bytes: Uint8Array, filename: string) {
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

function safeName(name: string) {
	return name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9_-]/g, "");
}
