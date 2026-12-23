import { useEffect, useState } from "react";
import { type AssessmentSummary, fetchAssessments } from "@/api/coachPhysical";
import { Alert, LoadingState } from "@/components/ui";
import { t } from "@/i18n";
import { AssessmentList } from "./AssessmentList";
import { FitnessComparisonPanel } from "./FitnessComparisonPanel";

/**
 * The team's part of the physical report, under the squad: two testing sessions compared, and the
 * sessions themselves. Each player's own report opens from their dialog.
 */
export function TeamPhysicalSection({ teamId }: { readonly teamId: string }) {
	const [assessments, setAssessments] = useState<AssessmentSummary[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let current = true;
		setAssessments(null);
		setError(null);
		fetchAssessments(teamId)
			.then((sessions) => current && setAssessments(sessions))
			.catch((err) => {
				if (current) setError(err instanceof Error ? err.message : t("coach.physical.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [teamId]);

	return (
		<section aria-labelledby="team-physical" className="space-y-6">
			<header>
				<h2 id="team-physical" className="text-lg font-semibold text-on-surface">
					{t("coach.physical.title")}
				</h2>
				<p className="mt-1 max-w-2xl text-sm text-text-light">{t("coach.physical.hint")}</p>
			</header>
			{error && <Alert>{error}</Alert>}
			{!error && assessments === null && <LoadingState />}
			{assessments && (
				<>
					<FitnessComparisonPanel teamId={teamId} assessments={assessments} />
					<AssessmentList
						assessments={assessments}
						newHref={`/treinador/equipas/${teamId}/fisico/avaliacoes/nova`}
						hrefFor={(id) => `/treinador/equipas/${teamId}/fisico/avaliacoes/${id}`}
					/>
				</>
			)}
		</section>
	);
}
