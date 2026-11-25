import { type AdminActivity, deleteActivity, fetchActivityDeletionImpact } from "@/api/activities";
import { HistoryDeleteDialog } from "@/features/admin/shared/HistoryDeleteDialog";
import { t } from "@/i18n";

interface ActivityDeleteDialogProps {
	activity: AdminActivity;
	onDeleted: () => void;
	onCancel: () => void;
}

/** Deletes an activity; one with enrolments, teams or bills needs its "sport level" typed back. */
export function ActivityDeleteDialog({
	activity,
	onDeleted,
	onCancel,
}: Readonly<ActivityDeleteDialogProps>) {
	return (
		<HistoryDeleteDialog
			title={t("admin.activities.deleteDialogTitle")}
			label={`${activity.sport} — ${activity.level}`}
			loadImpact={() => fetchActivityDeletionImpact(activity.id)}
			onDelete={async (confirm) => {
				const result = await deleteActivity(activity.id, confirm !== null, confirm ?? undefined);
				if (!result.deleted) throw new Error(result.message);
				onDeleted();
			}}
			onCancel={onCancel}
		/>
	);
}
