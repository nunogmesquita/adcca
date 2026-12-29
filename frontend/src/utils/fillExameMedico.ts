import { ageAt } from "./dateUtils";
import { openPdfForm, pdfForm } from "./pdfForms";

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

async function fillExameMedico(data: ExameMedicoData): Promise<Uint8Array> {
	const { setText, save } = await openPdfForm("/docs/exame_medico.pdf");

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

	return save();
}

export const exameMedicoForm = pdfForm("exame_medico", fillExameMedico);
