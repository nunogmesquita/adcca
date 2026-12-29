import type { IdDocumentType } from "@/utils/idDocuments";
import { downloadForm, downloadFormsZip, openPdfForm, printForms } from "./pdfForms";
import { safeName } from "./pdfUtils";

export interface Modelo2Data {
	athleteName: string;
	birthDate: string; // ISO: YYYY-MM-DD
	gender: string; // "M" | "F"
	cc?: string | null;
	/** Which document [cc] is the number of; absent reads as a Cartão de Cidadão. */
	idDocumentType?: IdDocumentType;
	phone?: string | null;
	parentName: string;
	parentPhone?: string | null;
	parentEmail: string;
	parentCc?: string | null;
	parentCcValidity?: string | null; // ISO: YYYY-MM-DD
	jerseyNumber?: number | null;
	season?: string | null; // e.g. "2026/2027"
	level?: string | null; // e.g. "Petizes", "Traquinas", "Benjamins", "Infantis", "Iniciados", "Juvenis", "Juniores"
}

/** The form's document codes: NIC (BI or CC), PAS (passport), TR (título de residência). */
export const MODELO2_DOCUMENT_CODES: Record<IdDocumentType, string> = {
	CITIZEN_CARD: "NIC",
	RESIDENCE_PERMIT: "TR",
	PASSPORT: "PAS",
};

export async function fillModelo2(data: Modelo2Data): Promise<Uint8Array> {
	const { setText, setCheckBox, save } = await openPdfForm("/docs/modelo2.pdf");

	const [year, month, day] = data.birthDate.split("-");

	// ─── HEADER (top of page) ───────────────────────────────────────────
	// Época Desportiva — year1 / year2 (y≈795)
	if (data.season) {
		const [year1, year2] = data.season.split("/");
		setText("1", year1);
		setText("2", year2);
	}

	// Gender: checkbox "6" = Masculino, "7" = Feminino (y≈735)
	setCheckBox("6", data.gender === "M");
	setCheckBox("7", data.gender === "F");

	// ─── IDENTIFICAÇÃO DO(A) JOGADOR(A) ─────────────────────────────────
	// Athlete full name — split across 2 lines if needed (y≈608, y≈596)
	setText("Text Field 40120", data.athleteName);

	// Birth date — dia / mês / ano (y≈572)
	setText("Text Field 40122", day);
	setText("Text Field 40124", month);
	setText("Text Field 40125", year);

	// Doc. de Identificação — the type's code in "Letras", the number in "Números" (y≈572)
	if (data.cc)
		setText("Text Field 40126", MODELO2_DOCUMENT_CODES[data.idDocumentType ?? "CITIZEN_CARD"]);
	setText("Text Field 40127", data.cc ?? "");

	// Check digit do nº de identificação civil (y≈546)
	// setText("Text Field 40123", ...); — we don't have this data

	// Email do jogador (y≈525)
	setText("Text Field 401015", data.parentEmail);

	// Telefone do jogador (y≈525)
	setText("Text Field 401017", data.phone ?? data.parentPhone ?? "");

	// ─── DECLARAÇÃO DO REPRESENTANTE LEGAL (bottom section) ─────────────
	// Parent / guardian name — "Eu, [name]" (y≈132)
	setText("Text Field 4086", data.parentName);

	// Parent CC number
	setText("Text Field 40100", data.parentCc);

	// Parent CC validity
	if (data.parentCcValidity) {
		const [pYear, pMonth, pDay] = data.parentCcValidity.split("-");
		setText("Text Field 4069", pDay);
		setText("Text Field 4070", pMonth);
		setText("Text Field 40108", pYear);
	}

	// Parent email (y≈55)
	setText("Text Field 401067", data.parentEmail);

	// Parent phone (y≈55)
	setText("Text Field 401069", data.parentPhone ?? "");

	// ─── Autorizo FPF — SIM checkbox at the very bottom (y≈33) ──────────
	setCheckBox("Check Box 99", true);

	// ─── CATEGORIA (y≈459) ──────────────────────────────────────────────
	if (data.level) {
		const levelLower = data.level.toLowerCase();
		// Map level names to PDF checkboxes
		const categoryMap: Record<string, string> = {
			juniores: "Check Box 34", // 03 · Júnior A (maps to Juniores)
			juvenis: "Check Box 35", // 05 · Júnior B (maps to Juvenis)
			iniciados: "Check Box 36", // 07 · Júnior C (maps to Iniciados)
			infantis: "Check Box 86", // 09 · Júnior D (maps to Infantis)
			benjamins: "Check Box 87", // 12 · Benjamim
			traquinas: "Check Box 88", // 15 · Traquina
			petizes: "Check Box 89", // 17 · Petiz
		};
		const checkboxName = categoryMap[levelLower];
		if (checkboxName) setCheckBox(checkboxName, true);
	}

	return save();
}

export async function downloadModelo2(data: Modelo2Data, filename?: string): Promise<void> {
	downloadForm(await fillModelo2(data), filename ?? `modelo2_${safeName(data.athleteName)}.pdf`);
}

export const printModelo2 = (data: Modelo2Data) => printModelo2Bulk([data]);

export const printModelo2Bulk = (dataList: Modelo2Data[]) => printForms(dataList, fillModelo2);

export const downloadModelo2Zip = (
	entries: { data: Modelo2Data; filename: string }[],
	zipName: string,
) => downloadFormsZip(entries, fillModelo2, zipName);
