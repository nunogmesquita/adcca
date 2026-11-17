import { ChoiceRow } from "@/components/ui";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { t } from "@/i18n";
import { useForwardPreselection, usePreselectedActivity } from "../activityPreselection";

/** First choice of the season's enrolment: a new athlete, a renewal, or a change of activities. */
export function StepType() {
	const { season } = useActiveSeason();
	const forward = useForwardPreselection();
	const preselect = usePreselectedActivity();

	return (
		<div className="grid grid-cols-1 gap-5 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-14">
			<h2 className="font-display text-left text-4xl font-extrabold leading-[1.05] text-navy-ink hyphens-none lg:text-[4.25rem] lg:leading-none">
				{t("enrollment.stepType.title")}
			</h2>

			<div className="flex flex-col gap-2">
				{preselect && (
					<p className="text-body-md border-l-4 border-primary bg-surface p-4 text-on-surface">
						{t("enrollment.stepType.preselected", { sport: preselect.sport })}
					</p>
				)}

				<ul className="flex flex-col gap-2">
					<li>
						<ChoiceRow
							to={forward("/inscricoes/novo")}
							title={t("enrollment.stepType.newEnrollment")}
							description={t("enrollment.stepType.newEnrollmentDesc")}
							action={t("enrollment.stepType.newEnrollmentAction")}
							tone="primary"
						/>
					</li>
					<li>
						<ChoiceRow
							to={forward("/inscricoes/renovacao")}
							title={t("enrollment.stepType.renewal")}
							description={t("enrollment.stepType.renewalDesc")}
							action={t("enrollment.stepType.renewalAction")}
						/>
					</li>
					<li>
						<ChoiceRow
							to={forward("/inscricoes/adicionar")}
							title={t("enrollment.stepType.addActivity")}
							description={
								season
									? t("enrollment.stepType.addActivityDesc", { season })
									: t("enrollment.stepType.addActivityDescNoSeason")
							}
							action={t("enrollment.stepType.addActivityAction")}
						/>
					</li>
				</ul>
			</div>
		</div>
	);
}
