import { useState } from "react";
import type { PortalAttendance } from "@/api/parentPortal";
import { EmptyState, Meter } from "@/components/ui";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { t } from "@/i18n";
import { formatDate, formatMonth } from "@/utils/dateUtils";

/** The latest month's attendance as counts and a bar, and every session on request. */
export function AttendanceSummary({ attendance }: Readonly<{ attendance: PortalAttendance }>) {
	const [showSessions, setShowSessions] = useState(false);
	const month = attendance.months[0];
	if (!month) return <EmptyState variant="section" message={t("parent.child.attendanceEmpty")} />;

	const total = month.present + month.late + month.excused + month.absent;
	const counts = [
		{ label: t("parent.attendance.shortPresent"), value: month.present },
		{ label: t("parent.attendance.shortLate"), value: month.late },
		{ label: t("parent.attendance.shortExcused"), value: month.excused },
		{ label: t("parent.attendance.shortAbsent"), value: month.absent },
	];
	return (
		<div className="space-y-3">
			<p className="text-sm text-on-surface-variant">
				{t("parent.child.attendanceMonth", { month: formatMonth(month.month, "long") })}
			</p>
			<Meter
				tone="success"
				value={total === 0 ? 0 : (month.present + month.late) / total}
				label={t("parent.attendance.meterLabel", { ...month })}
			/>
			<dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
				{counts.map((c) => (
					<div key={c.label}>
						<dt className="text-xs text-text-light">{c.label}</dt>
						<dd className="font-display text-2xl font-extrabold leading-tight text-on-surface">
							{c.value}
						</dd>
					</div>
				))}
			</dl>
			<button
				type="button"
				aria-expanded={showSessions}
				onClick={() => setShowSessions((v) => !v)}
				className="min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline"
			>
				{showSessions ? t("parent.child.attendanceHide") : t("parent.child.attendanceBySession")}
			</button>
			{showSessions && (
				<ul className="divide-y divide-border text-sm">
					{attendance.sessions.map((s) => (
						<li
							key={`${s.date}-${s.team}`}
							className="flex items-center justify-between gap-3 py-2"
						>
							<span>
								{formatDate(s.date)} <span className="text-text-light">{s.team}</span>
							</span>
							<StatusBadge kind="attendance" status={s.status} />
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
