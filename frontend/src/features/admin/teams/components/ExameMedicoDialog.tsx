import type { TeamAthlete } from "@/api/teams.ts";
import { t } from "@/i18n";
import { exameMedicoFields } from "@/utils/athleteForms";
import { exameMedicoForm, isEligibleForExameMedico } from "@/utils/fillExameMedico";
import { TeamPdfDialog } from "./TeamPdfDialog";

interface ExameMedicoDialogProps {
	readonly athletes: readonly TeamAthlete[];
	readonly teamName: string;
	readonly sport: string;
	readonly level: string;
	readonly onClose: () => void;
}

export function ExameMedicoDialog({
	athletes,
	teamName,
	sport,
	level,
	onClose,
}: ExameMedicoDialogProps) {
	return (
		<TeamPdfDialog
			athletes={athletes.filter((a) => isEligibleForExameMedico(a.birthDate))}
			title={t("admin.teams.exameMedicoDialogTitle", { team: teamName })}
			subtitle={t("admin.teams.exameMedicoSubtitle")}
			form={exameMedicoForm}
			dataOf={(_, athlete) => ({ ...exameMedicoFields(athlete), sport, level })}
			zipName={`exame_medico_${teamName.replace(/\s+/g, "_")}.zip`}
			onClose={onClose}
		/>
	);
}
