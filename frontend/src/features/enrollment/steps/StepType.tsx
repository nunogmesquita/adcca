import { LinkCard } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { useForwardPreselection, usePreselectedActivity } from "../activityPreselection";

/** First choice of the season's enrolment: a new athlete, a renewal, or one more activity. */
export function StepType() {
	const { season } = useActiveSeason();
	const forward = useForwardPreselection();
	const preselect = usePreselectedActivity();

	return (
		<div className="flex flex-col gap-6">
			<h2 className="text-headline-lg text-on-surface">{t("enrollment.stepType.title")}</h2>

			{preselect && (
				<p className="text-body-md border-l-4 border-primary bg-surface p-4 text-on-surface">
					{t("enrollment.stepType.preselected", { sport: preselect.sport })}
				</p>
			)}

			<ul className="grid grid-cols-1 gap-x-4 md:grid-cols-3">
				<li className="row-span-3 mb-4 grid grid-rows-subgrid">
					<LinkCard
						to={forward("/inscricoes/novo")}
						icon="person_add"
						title={t("enrollment.stepType.newEnrollment")}
						description={t("enrollment.stepType.newEnrollmentDesc")}
						action={t("enrollment.stepType.newEnrollmentAction")}
						tone="accent"
						aligned
					/>
				</li>
				<li className="row-span-3 mb-4 grid grid-rows-subgrid">
					<LinkCard
						to={forward("/inscricoes/renovacao")}
						icon="autorenew"
						title={t("enrollment.stepType.renewal")}
						description={t("enrollment.stepType.renewalDesc")}
						action={t("enrollment.stepType.renewalAction")}
						aligned
					/>
				</li>
				<li className="row-span-3 mb-4 grid grid-rows-subgrid">
					<LinkCard
						to={forward("/inscricoes/adicionar")}
						icon="add_circle"
						title={t("enrollment.stepType.addActivity")}
						description={
							season
								? t("enrollment.stepType.addActivityDesc", { season })
								: t("enrollment.stepType.addActivityDescNoSeason")
						}
						action={t("enrollment.stepType.addActivityAction")}
						aligned
					/>
				</li>
			</ul>
		</div>
	);
}
