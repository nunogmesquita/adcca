import { fetchAssessments } from "@/api/coachPhysical";
import { Alert, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { AssessmentList } from "./AssessmentList";
import { FitnessEvolutionPanel } from "./FitnessEvolutionPanel";

interface TeamPhysicalSectionProps {
	readonly teamId: string;
	readonly teamName: string;
}

/**
 * The team's part of the physical report, under the squad: the season's results test by test, and
 * the testing sessions themselves. Each player's own report opens from their dialog.
 */
export function TeamPhysicalSection({ teamId, teamName }: TeamPhysicalSectionProps) {
	const { data: assessments, status, error } = useAsync(() => fetchAssessments(teamId), [teamId]);

	return (
		<section aria-labelledby="team-physical" className="space-y-6">
			<header>
				<h2 id="team-physical" className="text-lg font-semibold text-on-surface">
					{t("coach.physical.title")}
				</h2>
				<p className="mt-1 max-w-2xl text-sm text-text-light">{t("coach.physical.hint")}</p>
			</header>
			{status === "error" && <Alert>{errorMessage(error, t("coach.physical.errorLoad"))}</Alert>}
			{status === "loading" && <LoadingState />}
			{assessments && (
				<>
					<FitnessEvolutionPanel teamId={teamId} teamName={teamName} />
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
