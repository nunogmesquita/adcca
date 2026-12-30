import { type ReactNode, useState } from "react";
import { type AthleteActivity, fetchAthleteActivities } from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";
import {
	CreateButton,
	DetailSection,
	EmptyState,
	LoadError,
	LoadingState,
	showSuccess,
} from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { ActivityDialog } from "./ActivityDialog";
import { ActivityRow } from "./ActivityRow";
import { RemoveActivityDialog } from "./RemoveActivityDialog";

interface ActivitiesSectionProps {
	readonly athlete: AthleteDetail;
	/** After an activity was added, changed or removed here: other parts of the page depend on them. */
	readonly onChanged: () => void;
}

type OpenDialog = { kind: "add" } | { kind: "edit" | "remove"; activity: AthleteActivity };

/**
 * What an athlete is enrolled in and the teams they play for, this season and any later one already
 * created, where the club adds, changes and removes activities. An archived athlete has to be restored
 * first.
 */
export function ActivitiesSection({ athlete, onChanged }: ActivitiesSectionProps) {
	const editable = !athlete.deletedAt;
	const load = useAsync(() => fetchAthleteActivities(athlete.id), [athlete.id, athlete.deletedAt]);
	const { data } = load;
	const [dialog, setDialog] = useState<OpenDialog | null>(null);
	const close = () => setDialog(null);

	function saved(message?: string) {
		close();
		showSuccess(message);
		load.refresh();
		onChanged();
	}

	return (
		<DetailSection
			title={t("admin.athletes.activities.title")}
			action={
				editable &&
				data &&
				data.seasons.length > 0 && (
					<CreateButton
						inSection
						label={t("admin.athletes.activities.add")}
						onClick={() => setDialog({ kind: "add" })}
					/>
				)
			}
		>
			{load.status === "loading" && <LoadingState />}
			{load.status === "error" && (
				<LoadError
					message={errorMessage(load.error, t("common.loadError"))}
					onRetry={load.reload}
				/>
			)}
			{data?.activities.length === 0 && (
				<EmptyState variant="section" message={t("admin.athletes.activities.empty")} />
			)}
			{data && data.activities.length > 0 && (
				<BySeason seasons={data.seasons} activities={data.activities}>
					{(activity) => (
						<ActivityRow
							key={activity.enrollmentId}
							activity={activity}
							onEdit={editable ? () => setDialog({ kind: "edit", activity }) : undefined}
							onRemove={editable ? () => setDialog({ kind: "remove", activity }) : undefined}
						/>
					)}
				</BySeason>
			)}
			{data && (dialog?.kind === "add" || dialog?.kind === "edit") && (
				<ActivityDialog
					athlete={athlete}
					current={data}
					editing={dialog.kind === "edit" ? dialog.activity : null}
					onClose={close}
					onSaved={() =>
						saved(dialog.kind === "add" ? t("admin.athletes.activities.added") : undefined)
					}
				/>
			)}
			{dialog?.kind === "remove" && (
				<RemoveActivityDialog
					athlete={athlete}
					activity={dialog.activity}
					onClose={close}
					onRemoved={() => saved(t("admin.athletes.activities.removed"))}
				/>
			)}
		</DetailSection>
	);
}

interface BySeasonProps {
	readonly seasons: readonly string[];
	readonly activities: readonly AthleteActivity[];
	readonly children: (activity: AthleteActivity) => ReactNode;
}

/** The list, under a heading per season once there is something in a season after the current one. */
function BySeason({ seasons, activities, children }: BySeasonProps) {
	const used = seasons.filter((season) => activities.some((a) => a.season === season));
	const onlyCurrent = used.every((season) => season === seasons[0]);
	return used.map((season) => (
		<div key={season} className="not-first:mt-5">
			{!onlyCurrent && (
				<h3 className="mb-3 text-sm font-medium text-text-light">
					{t("admin.athletes.activities.season", { season })}
				</h3>
			)}
			<ul className="divide-y divide-border">
				{activities.filter((activity) => activity.season === season).map(children)}
			</ul>
		</div>
	));
}
