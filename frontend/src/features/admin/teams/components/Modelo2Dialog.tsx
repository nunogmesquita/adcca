import { fetchAthleteById } from "@/api/admin.ts";
import type { TeamAthlete } from "@/api/teams.ts";
import { t } from "@/i18n";
import {
	downloadModelo2,
	downloadModelo2Zip,
	type Modelo2Data,
	printModelo2Bulk,
} from "@/utils/fillModelo2.ts";
import { TeamPdfDialog, type TeamPdfEntry } from "./TeamPdfDialog";

interface Modelo2DialogProps {
	athletes: TeamAthlete[];
	teamName: string;
	season?: string;
	level?: string;
	onClose: () => void;
}

export function Modelo2Dialog({
	athletes,
	teamName,
	season,
	level,
	onClose,
}: Readonly<Modelo2DialogProps>) {
	const handleBuildEntry = async (ta: TeamAthlete): Promise<TeamPdfEntry<Modelo2Data>> => {
		const full = await fetchAthleteById(ta.id);
		return {
			filename: `modelo2_${full.name.replace(/\s+/g, "_")}.pdf`,
			data: {
				athleteName: full.name,
				birthDate: full.birthDate,
				gender: full.gender,
				nif: full.nif,
				cc: full.cc,
				niss: full.niss,
				healthNumber: full.healthNumber,
				address: full.address,
				zipCode: full.zipCode,
				city: full.city,
				phone: full.phone,
				parentName: full.parent.name,
				parentPhone: full.parent.phone,
				parentEmail: full.parent.email,
				parentRelation: full.parent.relation,
				parentCc: full.parent.cc,
				parentCcValidity: full.parent.ccValidity,
				jerseyNumber: ta.jerseyNumber,
				season,
				level,
			},
		};
	};

	const handlePrint = (entries: TeamPdfEntry<Modelo2Data>[]) =>
		printModelo2Bulk(entries.map((e) => e.data));

	const handleDownload = async (entries: TeamPdfEntry<Modelo2Data>[], zipName: string) => {
		if (entries.length === 1 && entries[0]) {
			await downloadModelo2(entries[0].data, entries[0].filename);
		} else {
			await downloadModelo2Zip(entries, zipName);
		}
	};

	return (
		<TeamPdfDialog
			athletes={athletes}
			title={t("admin.teams.modelo2DialogTitle", { team: teamName })}
			subtitle={t("admin.teams.modelo2Subtitle")}
			onBuildEntry={handleBuildEntry}
			onPrint={handlePrint}
			onDownload={handleDownload}
			zipBaseName={`modelo2_${teamName.replace(/\s+/g, "_")}`}
			renderAthleteExtra={(a) =>
				a.jerseyNumber != null ? (
					<span className="text-xs text-text-light">#{a.jerseyNumber}</span>
				) : null
			}
			onClose={onClose}
		/>
	);
}
