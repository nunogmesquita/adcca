import { useEffect, useState } from "react";
import {
	type AssessmentSummary,
	fetchAssessments,
	fetchPhysicalOverview,
	type PhysicalAthlete,
} from "@/api/coachPhysical";
import { Alert, EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { AssessmentList } from "../components/AssessmentList";
import { FitnessComparisonPanel } from "../components/FitnessComparisonPanel";
import { PhysicalSquadList } from "../components/PhysicalSquadList";
import { useTeamContext, useTeamFeatures } from "./TeamContext";

/** The team's physical tab: who may be monitored and how they are, and the testing sessions. */
export function PhysicalPage() {
	const { teamId } = useTeamContext();
	const features = useTeamFeatures();
	const [athletes, setAthletes] = useState<PhysicalAthlete[] | null>(null);
	const [assessments, setAssessments] = useState<AssessmentSummary[]>([]);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		setAthletes(null);
		Promise.all([fetchPhysicalOverview(teamId), fetchAssessments(teamId)])
			.then(([overview, sessions]) => {
				if (!current) return;
				setAthletes(overview);
				setAssessments(sessions);
				setError(null);
			})
			.catch((err) => {
				if (current) setError(err instanceof Error ? err.message : t("coach.physical.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [teamId]);

	if (error) return <Alert>{error}</Alert>;
	if (athletes === null) {
		return <p className="text-sm text-text-light">{t("coach.physical.loading")}</p>;
	}

	return (
		<div className="space-y-8">
			<header>
				<h2 className="text-lg font-semibold text-on-surface">{t("coach.physical.title")}</h2>
				<p className="mt-1 max-w-2xl text-sm text-text-light">{t("coach.physical.hint")}</p>
			</header>

			<section aria-label={t("coach.physical.squad.title")} className="space-y-3">
				<h3 className="text-base font-semibold text-on-surface">
					{t("coach.physical.squad.title")}
				</h3>
				{athletes.length === 0 ? (
					<EmptyState message={t("coach.physical.squad.empty")} />
				) : (
					<PhysicalSquadList
						athletes={athletes}
						reportHref={(athleteId) => `/treinador/atletas/${athleteId}/fisico`}
						showBirthQuarter={features.growth}
					/>
				)}
			</section>

			<FitnessComparisonPanel
				teamId={teamId}
				assessments={assessments}
				athletes={athletes}
				showGrowth={features.growth}
			/>

			<AssessmentList
				assessments={assessments}
				newHref="avaliacoes/nova"
				hrefFor={(id) => `avaliacoes/${id}`}
			/>
		</div>
	);
}
