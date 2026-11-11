import { ICONS, Icon } from "@/components/ui";
import { schoolYearLabel } from "@/data/constants";
import { t } from "@/i18n";
import { money } from "@/utils/money";
import type { ScheduleBlock } from "./schedule.utils";

/** What the schedule knows about one block; the desktop tooltip and the touch sheet share it. */
export function ScheduleBlockDetails({ block }: Readonly<{ block: ScheduleBlock }>) {
	const { activity } = block;
	return (
		<div className="mt-2 space-y-1 text-[11px] text-text pointer-coarse:text-sm">
			<p>
				<span className="font-medium">{t("admin.schedules.tooltipSchedule")}</span>{" "}
				{block.startTime}–{block.endTime}
			</p>
			<p>
				<span className="font-medium">{t("admin.schedules.tooltipLocation")}</span>{" "}
				{activity.location}
			</p>
			<p>
				<span className="font-medium">{t("admin.schedules.tooltipCoach")}</span>{" "}
				{activity.coach ?? t("admin.activities.coachTbd")}
			</p>
			<p>
				<span className="font-medium">{t("admin.schedules.tooltipProgram")}</span>{" "}
				{activity.program}
			</p>
			{activity.birthYears.length > 0 && (
				<p>
					<span className="font-medium">{t("admin.schedules.tooltipBirth")}</span>{" "}
					{activity.birthYears.join(", ")}
				</p>
			)}
			{activity.schoolYears.length > 0 && (
				<p>
					<span className="font-medium">{t("admin.schedules.tooltipSchool")}</span>{" "}
					{activity.schoolYears.map((sy) => schoolYearLabel(sy)).join(", ")}
				</p>
			)}
			<p>
				<span className="font-medium">{t("admin.schedules.tooltipPrice")}</span>{" "}
				{t("common.pricePerMonth", { price: money(activity.price) })}
			</p>
			{activity.note && (
				<p className="mt-1 flex items-start gap-1 italic text-status-warning-text">
					<Icon name={ICONS.warning} size={16} />
					{activity.note}
				</p>
			)}
		</div>
	);
}
