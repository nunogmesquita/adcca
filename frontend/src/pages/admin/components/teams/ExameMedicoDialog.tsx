import { fetchAthleteById } from "../../../../api/admin";
import type { TeamAthlete } from "../../../../api/teams";
import {
	downloadExameMedico,
	downloadExameMedicoZip,
	type ExameMedicoData,
	isEligibleForExameMedico,
	printExameMedicoBulk,
} from "../../../../utils/fillExameMedico";
import { TeamPdfDialog, type TeamPdfEntry } from "./TeamPdfDialog";

interface ExameMedicoDialogProps {
	athletes: TeamAthlete[];
	teamName: string;
	sport?: string;
	level?: string;
	onClose: () => void;
}

export function ExameMedicoDialog({
	athletes,
	teamName,
	sport,
	level,
	onClose,
}: ExameMedicoDialogProps) {
	const eligible = athletes.filter((a) => isEligibleForExameMedico(a.birthDate));

	const handleBuildEntry = async (ta: TeamAthlete): Promise<TeamPdfEntry<ExameMedicoData>> => {
		const full = await fetchAthleteById(ta.id);
		return {
			filename: `exame_medico_${full.name.replace(/\s+/g, "_")}.pdf`,
			data: {
				athleteName: full.name,
				birthDate: full.birthDate,
				cc: full.cc,
				address: full.address,
				zipCode: full.zipCode,
				city: full.city,
				phone: full.phone,
				parentPhone: full.parent.phone,
				sport,
				level,
			},
		};
	};

	const handlePrint = (entries: TeamPdfEntry<ExameMedicoData>[]) =>
		printExameMedicoBulk(entries.map((e) => e.data));

	const handleDownload = async (entries: TeamPdfEntry<ExameMedicoData>[], zipName: string) => {
		if (entries.length === 1 && entries[0]) {
			await downloadExameMedico(entries[0].data, entries[0].filename);
		} else {
			await downloadExameMedicoZip(entries, zipName);
		}
	};

	return (
		<TeamPdfDialog
			athletes={eligible}
			title={`Exame Médico — ${teamName}`}
			subtitle="Selecione os atletas para gerar o Exame Médico. (≥ 6 anos)"
			onBuildEntry={handleBuildEntry}
			onPrint={handlePrint}
			onDownload={handleDownload}
			zipBaseName={`exame_medico_${teamName.replace(/\s+/g, "_")}`}
			onClose={onClose}
		/>
	);
}
