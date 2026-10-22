import { ConfirmDialog } from "@/components/ui";
import { weekdayLabel } from "@/data/constants";
import { t } from "@/i18n";
import type { ScheduleSlot, SlotOverlap } from "../scheduleEntries";

interface ScheduleOverlapDialogProps {
	overlaps: SlotOverlap[] | null;
	onConfirm: () => void;
	onCancel: () => void;
}

function describeSlot(s: ScheduleSlot) {
	return `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`;
}

/** Warns that slots of the activity overlap and lets the admin save anyway. */
export function ScheduleOverlapDialog({
	overlaps,
	onConfirm,
	onCancel,
}: Readonly<ScheduleOverlapDialogProps>) {
	return (
		<ConfirmDialog
			open={overlaps !== null}
			title={t("admin.activities.form.overlapTitle")}
			message={t("admin.activities.form.overlapMessage")}
			confirmLabel={t("admin.activities.form.overlapConfirm")}
			variant="primary"
			onConfirm={onConfirm}
			onCancel={onCancel}
		>
			<ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-on-surface">
				{(overlaps ?? []).map((o) => (
					<li key={`${describeSlot(o.first)}|${describeSlot(o.second)}`}>
						{t("admin.activities.form.overlapPair", {
							first: describeSlot(o.first),
							second: describeSlot(o.second),
						})}
					</li>
				))}
			</ul>
		</ConfirmDialog>
	);
}
