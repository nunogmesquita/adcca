import { useState } from "react";
import {
	type AthleteActivity,
	fetchActivityRemoval,
	removeAthleteActivity,
} from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";
import {
	type InvoiceChoices,
	InvoiceDecisionFields,
	initialInvoiceChoices,
	invoiceChoicesValid,
	toInvoiceAdjustments,
} from "@/components/form";
import { Alert, FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { genderKey } from "@/utils/genderKey";
import { firstName, shortName } from "@/utils/shortName";
import { ChangeSummary } from "./ChangeSummary";
import { removalRows } from "./changeRows";
import { activityName, guardianKey } from "./words";

interface RemoveActivityDialogProps {
	readonly athlete: AthleteDetail;
	readonly activity: AthleteActivity;
	readonly onClose: () => void;
	readonly onRemoved: () => void;
}

/**
 * Takes an activity from an athlete, saying first what that does, with a decision for each invoice
 * already issued with it. Without any other activity the athlete is archived.
 */
export function RemoveActivityDialog({
	athlete,
	activity,
	onClose,
	onRemoved,
}: RemoveActivityDialogProps) {
	const { data: preview, ...load } = useAsync(
		() => fetchActivityRemoval(athlete.id, activity.enrollmentId),
		[athlete.id, activity.enrollmentId],
	);
	const [changed, setChanged] = useState<InvoiceChoices | null>(null);
	const choices = changed ?? initialInvoiceChoices(preview?.invoices ?? []);
	const guardian =
		`admin.athletes.activities.guardian.${guardianKey(athlete.parent.relation)}` as const;

	async function remove() {
		if (!preview) return;
		await removeAthleteActivity(
			athlete.id,
			activity.enrollmentId,
			toInvoiceAdjustments(preview.invoices, choices),
		);
		onRemoved();
	}

	return (
		<FormDialog
			title={t("admin.athletes.activities.remove", { activity: activityName(activity) })}
			description={t("admin.athletes.activities.who", {
				name: shortName(athlete.name),
				season: activity.season,
			})}
			submitLabel={
				preview?.athleteArchived
					? t("admin.athletes.activities.removal.confirmLast")
					: t("admin.athletes.activities.removal.confirm")
			}
			submittingLabel={t("admin.athletes.activities.removal.removing")}
			submitDisabled={!preview || !invoiceChoicesValid(choices)}
			destructive
			onSubmit={remove}
			onClose={onClose}
		>
			{load.status === "loading" && <LoadingState />}
			{load.status === "error" && (
				<LoadError
					message={errorMessage(load.error, t("common.loadError"))}
					onRetry={load.reload}
				/>
			)}
			{preview && (
				<>
					{preview.athleteArchived && (
						<Alert tone="info">
							{t(`gendered.${genderKey(athlete.gender)}.lastActivity`, {
								name: firstName(athlete.name),
							})}
							{preview.parentArchived &&
								` ${t(`${guardian}.archivedToo`, { name: shortName(athlete.parent.name) })}`}
						</Alert>
					)}
					<ChangeSummary rows={removalRows(activity, preview, t(`${guardian}.told`))} />
					{preview.invoices.length > 0 && (
						<div className="space-y-3">
							<p className="text-sm text-on-surface">
								{t("admin.athletes.activities.removal.invoices")}
							</p>
							<InvoiceDecisionFields
								invoices={preview.invoices}
								choices={choices}
								onChange={setChanged}
							/>
						</div>
					)}
					{preview.pendingPurchases.length > 0 && (
						<Alert tone="warning">
							<p>{t("admin.athletes.archive.pending")}</p>
							<ul className="mt-1 list-disc pl-5">
								{preview.pendingPurchases.map((purchase) => (
									<li key={purchase}>{purchase}</li>
								))}
							</ul>
						</Alert>
					)}
				</>
			)}
		</FormDialog>
	);
}
