import { useCallback, useEffect, useRef, useState } from "react";
import { type Certification, fetchCertification } from "@/api/certification";
import { fetchSeasons, type Season } from "@/api/seasons";
import { SelectField } from "@/components/form/SelectField";
import { Alert, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { InjuryRegisterPanel } from "./components/InjuryRegisterPanel";
import { TeamDossiers } from "./components/TeamDossiers";
import { WeekMapPanel } from "./components/WeekMapPanel";

/** What the club hands FPF for its yearly certification, drawn from what the app already holds. */
export function CertificationPage() {
	const [season, setSeason] = useState<string | null>(null);
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [certification, setCertification] = useState<Certification | null>(null);
	const [error, setError] = useState<string | null>(null);
	// Only the latest load counts: a slow answer for another season is dropped.
	const latest = useRef(0);

	const load = useCallback(() => {
		latest.current += 1;
		const mine = latest.current;
		fetchCertification(season)
			.then((loaded) => {
				if (mine !== latest.current) return;
				setCertification(loaded);
				setError(null);
			})
			.catch((err) => {
				if (mine !== latest.current) return;
				setError(errorMessage(err, t("admin.certification.errorLoad")));
			});
	}, [season]);

	useEffect(() => {
		fetchSeasons().then(setSeasons).catch(reportRequestFailure);
	}, []);
	useEffect(load, [load]);

	return (
		<div className="space-y-5">
			<PageHeader
				title={t("admin.certification.title")}
				subtitle={t("admin.certification.subtitle")}
			/>
			{error && <Alert>{error}</Alert>}
			{!certification && !error && <LoadingState />}
			{certification && (
				<>
					{seasons.length > 1 && (
						<div className="max-w-xs">
							<SelectField
								label={t("admin.certification.season")}
								value={season ?? certification.season}
								options={seasons.map((s) => ({ value: s.name, label: s.name }))}
								onChange={setSeason}
							/>
						</div>
					)}
					{certification.teams.length === 0 ? (
						<EmptyState message={t("admin.certification.empty")} />
					) : (
						// Another season's files and answers must not linger in the panels.
						<div key={certification.season} className="space-y-5">
							<TeamDossiers
								teams={certification.teams}
								season={certification.season}
								onChange={load}
							/>
							<div className="grid items-start gap-5 lg:grid-cols-2">
								<WeekMapPanel certification={certification} onChange={load} />
								<InjuryRegisterPanel certification={certification} onChange={load} />
							</div>
						</div>
					)}
				</>
			)}
		</div>
	);
}
