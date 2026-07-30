import type { AdminActivity } from "@/api/activities";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface ActivityDeleteDialogProps {
	activity: AdminActivity;
	warning: string | null;
	onConfirm: () => void;
	onForceConfirm: () => void;
	onCancel: () => void;
}

export function ActivityDeleteDialog({
	activity,
	warning,
	onForceConfirm,
	onConfirm,
	onCancel,
}: Readonly<ActivityDeleteDialogProps>) {
	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("admin.activities.deleteDialogTitle")}
			maxWidth="max-w-md"
		>
			{warning ? (
				<>
					<div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
						{warning}
					</div>
					<DialogFooter>
						<Button variant="outline" onClick={onCancel}>
							{t("common.cancel")}
						</Button>
						<Button variant="destructive" onClick={onForceConfirm}>
							{t("admin.activities.deleteForce")}
						</Button>
					</DialogFooter>
				</>
			) : (
				<>
					<p className="text-sm text-text-light">
						{t("admin.activities.deleteConfirm")}{" "}
						<strong>
							{activity.sport} — {activity.level}
						</strong>
						<span>?</span>
					</p>
					<DialogFooter>
						<Button variant="outline" onClick={onCancel}>
							{t("common.cancel")}
						</Button>
						<Button variant="destructive" onClick={onConfirm}>
							{t("common.delete")}
						</Button>
					</DialogFooter>
				</>
			)}
		</Dialog>
	);
}
