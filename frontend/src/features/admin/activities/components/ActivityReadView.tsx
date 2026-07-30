import type React from "react";
import type { AdminActivity } from "@/api/activities";
import { schoolYearLabel, weekdayLabel } from "@/data/constants";
import { t } from "@/i18n";

interface ActivityReadViewProps {
	activity: AdminActivity;
}

export function ActivityReadView({ activity }: Readonly<ActivityReadViewProps>) {
	return (
		<div className="space-y-8">
			<ReadSection title={t("admin.activities.readView.activity")}>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<ReadField label={t("admin.activities.detail.sport")} value={activity.sport} />
					<ReadField label={t("admin.activities.detail.level")} value={activity.level} />
					<ReadField label={t("admin.activities.detail.price")} value={`${activity.price} EUR`} />
					<ReadField label={t("admin.activities.detail.location")} value={activity.location} />
					<ReadField label={t("admin.activities.detail.program")} value={activity.program} />
					<ReadField
						label={t("admin.activities.detail.coach")}
						value={activity.coach ?? t("admin.activities.coachTbd")}
					/>
					<ReadField
						label={t("admin.activities.readView.startDate")}
						value={
							activity.startDate ? new Date(activity.startDate).toLocaleDateString("pt-PT") : ""
						}
					/>
					<ReadField label={t("admin.activities.readView.note")} value={activity.note ?? ""} />
					<ReadField
						label={t("admin.activities.detail.insurance")}
						value={activity.insuranceFee != null ? `${activity.insuranceFee} EUR` : ""}
					/>
					<ReadField
						label={t("admin.activities.detail.annualFee")}
						value={
							activity.annualEnrollmentFee != null ? `${activity.annualEnrollmentFee} EUR` : ""
						}
					/>
				</div>
			</ReadSection>
			<ReadSection title={t("admin.activities.readView.schedule")}>
				<div className="space-y-1">
					{activity.schedule.map((s) => (
						<p key={`${s.weekday}-${s.startTime}`} className="text-sm text-gray-800">
							<span className="font-medium">{weekdayLabel(s.weekday)}</span> {s.startTime}–
							{s.endTime}
						</p>
					))}
				</div>
			</ReadSection>
			<ReadSection title={t("admin.activities.readView.birthYears")}>
				<p className="text-sm text-gray-800">
					{activity.birthYears.length > 0 ? activity.birthYears.join(", ") : "—"}
				</p>
			</ReadSection>
			<ReadSection title={t("admin.activities.readView.schoolYears")}>
				{activity.schoolYears.length > 0 ? (
					<div className="flex flex-wrap gap-2">
						{activity.schoolYears.map((sy) => (
							<span
								key={sy}
								className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary"
							>
								{schoolYearLabel(sy)}
							</span>
						))}
					</div>
				) : (
					<p className="text-sm text-gray-800">—</p>
				)}
			</ReadSection>
		</div>
	);
}

function ReadSection({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
	return (
		<div className="mb-2">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}

function ReadField({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div>
			<p className="text-xs font-medium text-text-light mb-1">{label}</p>
			<p className="text-sm text-gray-800">{value || "—"}</p>
		</div>
	);
}
