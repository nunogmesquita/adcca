import type { ReactNode } from "react";
import type { ActivityGroupResponse, ActivitySelection } from "@/api/client";
import { FormStep, NavButtons } from "@/components/form";
import { Alert } from "@/components/ui";
import { t } from "@/i18n";
import { genderKey } from "@/utils/genderKey";
import { money } from "@/utils/money";
import { sameActivity } from "../activitySelection";

interface StepConfirmChangesProps {
	athlete: { name: string; gender: string };
	/** Every activity of the season, for the place and price of the chosen ones. */
	activities: ActivityGroupResponse[];
	selections: ActivitySelection[];
	removals: ActivitySelection[];
	/** No activity is left after the change, which archives the athlete. */
	willArchive: boolean;
	/** What the change costs, once the server has worked it out. */
	preview: ReactNode;
	submitting: boolean;
	error: string | null;
	onBack: () => void;
	onConfirm: () => void;
}

/** The activities to add and to remove, with what they cost, before the change is sent. */
export function StepConfirmChanges({
	athlete,
	activities,
	selections,
	removals,
	willArchive,
	preview,
	submitting,
	error,
	onBack,
	onConfirm,
}: Readonly<StepConfirmChangesProps>) {
	return (
		<FormStep
			title={t("enrollment.addActivity.changesTitle")}
			subtitle={t("enrollment.addActivity.changesSubtitle", { name: athlete.name })}
		>
			<ChangeList
				title={t("enrollment.addActivity.addedSectionTitle")}
				changes={selections}
				activities={activities}
				className="border-primary bg-primary/5"
			/>
			<ChangeList
				title={t("enrollment.addActivity.removedSectionTitle")}
				changes={removals}
				activities={activities}
				className="border-status-danger-text/30 bg-status-danger-bg"
			/>

			{preview}

			{willArchive && (
				<Alert tone="warning">
					{t(`gendered.${genderKey(athlete.gender)}.willArchiveNotice`, { name: athlete.name })}
				</Alert>
			)}

			{removals.length > 0 && (
				<p className="text-sm text-on-surface-variant">
					{t("enrollment.addActivity.billingNotice")}
				</p>
			)}

			{error && <Alert>{error}</Alert>}

			<NavButtons
				onBack={onBack}
				onNext={onConfirm}
				canProceed
				nextLabel={t("common.confirm")}
				loading={submitting}
				loadingText={t("enrollment.addActivity.submitting")}
			/>
		</FormStep>
	);
}

interface ChangeListProps {
	title: string;
	changes: ActivitySelection[];
	activities: ActivityGroupResponse[];
	/** The cards' colours: one for what is added, another for what is removed. */
	className: string;
}

function ChangeList({ title, changes, activities, className }: Readonly<ChangeListProps>) {
	if (changes.length === 0) return null;
	return (
		<div className="space-y-3">
			<h3 className="text-label text-on-surface-variant">{title}</h3>
			{changes.map(({ sport, level }) => {
				const activity = activities.find((a) => sameActivity(a, { sport, level }));
				return (
					<div key={`${sport}-${level}`} className={`border-2 p-4 ${className}`}>
						<div className="text-headline-sm text-on-surface">
							{activity?.program === "Hoopi" ? t("pages.schedules.hoopiPrefix", { sport }) : sport}
						</div>
						<div className="mt-0.5 text-xs font-medium text-secondary-ink">{level}</div>
						{activity && (
							<div className="mt-1 text-xs text-text-muted">
								{activity.location} · {t("common.pricePerMonth", { price: money(activity.price) })}
							</div>
						)}
					</div>
				);
			})}
		</div>
	);
}
