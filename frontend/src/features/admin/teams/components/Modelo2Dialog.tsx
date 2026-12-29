import type { TeamAthlete } from "@/api/teams.ts";
import { t } from "@/i18n";
import { modelo2Fields } from "@/utils/athleteForms";
import { modelo2Form } from "@/utils/fillModelo2";
import { TeamPdfDialog } from "./TeamPdfDialog";

interface Modelo2DialogProps {
	readonly athletes: readonly TeamAthlete[];
	readonly teamName: string;
	readonly season?: string;
	readonly level?: string;
	readonly onClose: () => void;
}

export function Modelo2Dialog({ athletes, teamName, season, level, onClose }: Modelo2DialogProps) {
	return (
		<TeamPdfDialog
			athletes={athletes}
			title={t("admin.teams.modelo2DialogTitle", { team: teamName })}
			subtitle={t("admin.teams.modelo2Subtitle")}
			form={modelo2Form}
			dataOf={({ jerseyNumber }, athlete) => ({
				...modelo2Fields(athlete),
				jerseyNumber,
				season,
				level,
			})}
			zipName={`modelo2_${teamName.replace(/\s+/g, "_")}.zip`}
			note={(a) =>
				a.jerseyNumber != null && <span className="text-xs text-text-light">#{a.jerseyNumber}</span>
			}
			onClose={onClose}
		/>
	);
}
