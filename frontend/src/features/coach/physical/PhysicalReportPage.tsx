import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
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
import { Alert, BackLink, Button, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { usePanelBase } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { EmdPanel } from "../components/EmdPanel";
import { GrowthPanel } from "../components/GrowthPanel";
import { InjuryLog } from "../components/InjuryLog";
import { Modelo2Panel } from "../components/Modelo2Panel";
import { PhysicalReportSheet } from "../components/PhysicalReportSheet";
import { ReportCharts } from "../components/ReportCharts";
import { ReportIndicators } from "../components/ReportIndicators";

/** One athlete's physical report and injury log, for whoever may see their history. */
export function PhysicalReportPage() {
	const { id = "" } = useParams<{ id: string }>();
	const base = usePanelBase();
	const navigate = useNavigate();
	const location = useLocation();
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
		return <LoadingState />;
	}

	// Only the coaches of the athlete's current squad, on their own team, write; the admin only reads.
	const canEdit = base === "/treinador" && report.canEdit;

	return (
		<div className="space-y-6">
			{/* Back where the coach came from (e.g. the squad, its player dialog open again); a page
			    opened on its own goes to the athlete's record. */}
			<BackLink
				onClick={() =>
					location.key === "default" ? navigate(`${base}/atletas/${id}`) : navigate(-1)
				}
			>
				{t("coach.physical.report.back")}
			</BackLink>

			<PageHeader
				title={report.name}
				subtitle={t("coach.physical.report.title")}
				actions={
					<Button variant="outline" onClick={() => window.print()}>
						{t("coach.physical.report.print")}
					</Button>
				}
			/>

			{report.allSeasons && <EmdPanel athleteId={id} canEdit={canEdit || base === "/admin"} />}
			{report.allSeasons && <Modelo2Panel athleteId={id} canEdit={canEdit || base === "/admin"} />}

			{!report.allSeasons && (
				<p className="text-sm text-text-light">{t("coach.physical.report.partial")}</p>
			)}

			<ReportIndicators report={report} />
			{report.sessions.length === 0 && (
				<EmptyState variant="section" message={t("coach.physical.report.noSessions")} />
			)}
			<ReportCharts report={report} />
			{report.allSeasons && <GrowthPanel athleteId={id} />}

			{(report.allSeasons || injuries.length > 0) && (
				<InjuryLog
					injuries={injuries}
					sports={report.sports ?? []}
					canEdit={canEdit}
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

			<PhysicalReportSheet report={report} issuedOn={todayIso()} />
		</div>
	);
}
