import { useState } from "react";
import type { CertificationTeam, DossierCheck } from "@/api/certification";
import { Badge, Button, ButtonLink, Disclosure, Panel } from "@/components/ui";
import { t } from "@/i18n";
import { DossierDialog } from "./DossierDialog";
import { SavedFileLine } from "./SavedFileLine";

interface TeamDossiersProps {
	readonly teams: readonly CertificationTeam[];
	readonly season: string;
	/** After a dossier is saved or deleted. */
	readonly onChange: () => void;
}

const isMissing = ({ done, total }: DossierCheck) => done < total;

/** Every team's training dossier: what each part still misses, and making the PDF. */
export function TeamDossiers({ teams, season, onChange }: TeamDossiersProps) {
	const [making, setMaking] = useState<CertificationTeam | null>(null);
	return (
		<Panel title={t("admin.certification.teams.title")}>
			<p className="text-sm text-text-light">{t("admin.certification.teams.hint")}</p>
			<div className="mt-2">
				{teams.map((team) => (
					<Disclosure key={team.id} summary={<TeamSummary team={team} />}>
						<div className="space-y-4">
							<ul className="grid gap-x-8 sm:grid-cols-2">
								{team.checks.map((check) => (
									<CheckRow key={check.part} check={check} />
								))}
							</ul>
							<SavedFileLine file={team.dossier} onDeleted={onChange} />
							<div className="flex flex-wrap gap-2">
								<ButtonLink
									variant="outline"
									to={`/admin/certificacao/equipas/${team.id}/avaliacao`}
									aria-label={t("admin.certification.teams.evaluateFor", { team: team.name })}
								>
									{t("admin.certification.teams.evaluate")}
								</ButtonLink>
								<Button
									onClick={() => setMaking(team)}
									aria-label={t("admin.certification.teams.makeFor", { team: team.name })}
								>
									{team.dossier
										? t("admin.certification.file.again")
										: t("admin.certification.teams.make")}
								</Button>
							</div>
						</div>
					</Disclosure>
				))}
			</div>
			{making && (
				<DossierDialog
					team={making}
					season={season}
					onClose={() => setMaking(null)}
					onSaved={onChange}
				/>
			)}
		</Panel>
	);
}

function TeamSummary({ team }: { readonly team: CertificationTeam }) {
	const missing = team.checks.filter(isMissing).length;
	const status =
		missing === 1
			? t("admin.certification.teams.missingOne")
			: t("admin.certification.teams.missing", { count: missing });
	return (
		<span className="flex flex-wrap items-center gap-x-3 gap-y-1">
			<span className="font-semibold text-on-surface">{team.name}</span>
			<span className="text-sm text-text-light">
				{team.athletes === 1
					? t("admin.certification.teams.athletesOne")
					: t("admin.certification.teams.athletes", { count: team.athletes })}
			</span>
			<Badge variant={missing === 0 ? "green" : "amber"}>
				{missing === 0 ? t("admin.certification.teams.complete") : status}
			</Badge>
		</span>
	);
}

function CheckRow({ check }: { readonly check: DossierCheck }) {
	const { part, done, total } = check;
	const missing = isMissing(check);
	let state = t("admin.certification.teams.progress", { done, total });
	if (total === 0) state = t("admin.certification.teams.notDue");
	// The season's own objectives and plan are there or not; counting to one says nothing.
	else if (part === "OBJECTIVES" || part === "BLOCKS") {
		state = missing
			? t("admin.certification.teams.notFilled")
			: t("admin.certification.teams.filled");
	}
	return (
		<li className="flex items-baseline justify-between gap-3 border-b border-outline-variant py-2 text-sm">
			<span className="text-on-surface">{t(`admin.certification.teams.part.${part}`)}</span>
			<span
				className={`shrink-0 tabular-nums ${missing ? "font-medium text-status-warning-text" : "text-text-light"}`}
			>
				{state}
			</span>
		</li>
	);
}
