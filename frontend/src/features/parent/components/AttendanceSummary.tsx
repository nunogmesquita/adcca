import { useState } from "react";
import type { PortalAttendance, PortalAttendanceStatus } from "@/api/parentPortal";
import { Badge, Meter } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";

const MONTH_NAMES = [
	"janeiro",
	"fevereiro",
	"março",
	"abril",
	"maio",
	"junho",
	"julho",
	"agosto",
	"setembro",
	"outubro",
	"novembro",
	"dezembro",
];

const VARIANT: Record<PortalAttendanceStatus, "green" | "amber" | "gray" | "red"> = {
	PRESENT: "green",
	LATE: "amber",
	EXCUSED: "gray",
	ABSENT: "red",
};

function monthName(key: string): string {
	return MONTH_NAMES[Number(key.slice(5, 7)) - 1] ?? key;
}

/** The latest month's attendance as counts and a bar, and every session on request. */
export function AttendanceSummary({ attendance }: Readonly<{ attendance: PortalAttendance }>) {
	const [showSessions, setShowSessions] = useState(false);
	const month = attendance.months[0];
	if (!month) return <p className="text-sm text-text-light">{t("parent.child.attendanceEmpty")}</p>;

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
				{t("parent.child.attendanceMonth", { month: monthName(month.month) })}
			</p>
			<Meter
				tone="success"
				value={total === 0 ? 0 : (month.present + month.late) / total}
				label={t("parent.attendance.meterLabel", { ...month })}
			/>
			<dl className="grid grid-cols-4 gap-2">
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
							<Badge variant={VARIANT[s.status]}>{t(`parent.attendance.${s.status}`)}</Badge>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
