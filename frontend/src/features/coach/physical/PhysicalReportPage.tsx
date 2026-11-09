import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import {
	addGateTest,
	deleteInjury,
	fetchInjuries,
	fetchPhysicalReport,
	type Injury,
	moveInjuryStage,
	type PhysicalReport,
	saveClearance,
	startInjury,
	updateInjury,
	uploadClearance,
} from "@/api/coachPhysical";
import { Alert, Button, PageHeader } from "@/components/ui";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { EmdPanel } from "../components/EmdPanel";
import { GrowthPanel } from "../components/GrowthPanel";
import { InjuryLog } from "../components/InjuryLog";
import { PhysicalReportSheet } from "../components/PhysicalReportSheet";
import { ReportCharts } from "../components/ReportCharts";
import { ReportIndicators } from "../components/ReportIndicators";

/** One athlete's physical report and injury log, for whoever may see their history. */
export function PhysicalReportPage() {
	const { id = "" } = useParams<{ id: string }>();
	const base = usePanelBase();
	const [report, setReport] = useState<PhysicalReport | null>(null);
	const [injuries, setInjuries] = useState<Injury[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const loaded = await fetchPhysicalReport(id);
			setReport(loaded);
			// Injuries are kept apart: they show even while the rest is locked, to those who may see them.
			setInjuries(loaded.allSeasons ? await fetchInjuries(id).catch(() => []) : []);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.physical.report.errorLoad"));
		}
	}, [id]);

	useEffect(() => {
		void load();
	}, [load]);

	if (error) return <Alert>{error}</Alert>;
	if (!report || injuries === null) {
		return <p className="text-sm text-text-light">{t("coach.physical.report.loading")}</p>;
	}

	// Only the coaches of the athlete's current squad write; the admin only reads.
	const canEdit = base === "/treinador" && report.allSeasons;

	return (
		<div className="space-y-6">
			<Link
				to={`${base}/atletas/${id}`}
				className="inline-flex min-h-11 items-center gap-1 text-sm text-text-light transition hover:text-primary"
			>
				<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
					arrow_back
				</span>
				{t("coach.physical.report.back")}
			</Link>

			<PageHeader
				title={report.name}
				subtitle={t("coach.physical.report.title")}
				actions={
					report.consent && (
						<Button variant="outline" onClick={() => window.print()}>
							{t("coach.physical.report.print")}
						</Button>
					)
				}
			/>

			{!report.consent && (
				<Alert tone="warning">
					<p>{t("coach.physical.report.locked")}</p>
					<p className="mt-1 text-xs">{t("coach.physical.report.lockedHint")}</p>
				</Alert>
			)}
			{report.allSeasons && <EmdPanel athleteId={id} canEdit={canEdit || base === "/admin"} />}

			{report.consent && !report.allSeasons && (
				<p className="text-sm text-text-light">{t("coach.physical.report.partial")}</p>
			)}

			{report.consent && (
				<>
					<ReportIndicators report={report} />
					{report.sessions.length === 0 && (
						<p className="text-sm text-text-light">{t("coach.physical.report.noSessions")}</p>
					)}
					<ReportCharts report={report} />
					{report.allSeasons && <GrowthPanel athleteId={id} canEdit={canEdit} />}
				</>
			)}

			{(report.allSeasons || injuries.length > 0) && (
				<InjuryLog
					injuries={injuries}
					sports={report.sports ?? []}
					canEdit={canEdit}
					detailed={report.consent}
					onStart={async (input) => {
						await startInjury(id, input);
						await load();
					}}
					onUpdate={async (injuryId, input) => {
						await updateInjury(id, injuryId, input);
						await load();
					}}
					onDelete={async (injuryId) => {
						await deleteInjury(id, injuryId);
						await load();
					}}
					onMoveStage={async (injuryId, stage) => {
						await moveInjuryStage(id, injuryId, stage);
						await load();
					}}
					onGateTest={async (injuryId, input) => {
						await addGateTest(id, injuryId, input);
						await load();
					}}
					onClearance={async (injuryId, { file, ...clearance }) => {
						const documentId = await uploadClearance(id, injuryId, file);
						await saveClearance(id, injuryId, { ...clearance, documentId });
						await load();
					}}
				/>
			)}

			{report.consent && <PhysicalReportSheet report={report} issuedOn={todayIso()} />}
		</div>
	);
}
