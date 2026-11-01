import type { PhysicalReport } from "@/api/coachPhysical";
import { t } from "@/i18n";
import { formatChange, formatLoad, formatNumber } from "../physical/physical";

interface Indicator {
	readonly key: string;
	readonly label: string;
	readonly value: string;
	readonly detail?: string;
	readonly explain: string;
}

interface ReportIndicatorsProps {
	readonly report: Pick<PhysicalReport, "attendance" | "load">;
}

/** The numbers of the report, each with a plain-Portuguese line on what it means. */
export function ReportIndicators({ report }: ReportIndicatorsProps) {
	const { attendance, load } = report;
	const none = t("coach.physical.report.none");
	const unit = t("coach.physical.report.unit");
	const indicators: Indicator[] = [
		{
			key: "attendance",
			label: t("coach.physical.report.attendance"),
			value: attendance?.percent == null ? none : `${attendance.percent}%`,
			detail: attendance
				? t("coach.physical.report.attendanceDetail", {
						attended: String(attendance.attended),
						sessions: String(attendance.sessions),
					})
				: undefined,
			explain: t("coach.physical.report.explain.attendance"),
		},
		...(load
			? [
					{
						key: "weekLoad",
						label: t("coach.physical.report.weekLoad"),
						value: `${formatLoad(load.weekLoad)} ${unit}`,
						explain: t("coach.physical.report.explain.weekLoad"),
					},
					{
						key: "weekChange",
						label: t("coach.physical.report.weekChange"),
						value: load.weekChangePercent == null ? none : formatChange(load.weekChangePercent),
						explain: t("coach.physical.report.explain.weekChange"),
					},
					{
						key: "monotony",
						label: t("coach.physical.report.monotony"),
						value: load.monotony == null ? none : formatNumber(load.monotony),
						explain: t("coach.physical.report.explain.monotony"),
					},
					{
						key: "strain",
						label: t("coach.physical.report.strain"),
						value: load.strain == null ? none : formatLoad(load.strain),
						explain: t("coach.physical.report.explain.strain"),
					},
				]
			: []),
	];

	return (
		<section className="space-y-3">
			<dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{indicators.map((indicator) => (
					<div key={indicator.key} className="rounded-xl border border-border bg-surface p-4">
						<dt className="text-sm font-medium text-on-surface">{indicator.label}</dt>
						<dd className="mt-1 font-display text-3xl text-on-surface">
							{indicator.value}
							{indicator.detail && (
								<span className="ml-2 font-body text-xs text-text-light">{indicator.detail}</span>
							)}
						</dd>
						<dd className="mt-2 text-xs text-text-light">{indicator.explain}</dd>
					</div>
				))}
			</dl>
			{load && <p className="text-xs text-text-light">{t("coach.physical.report.loadNote")}</p>}
		</section>
	);
}
