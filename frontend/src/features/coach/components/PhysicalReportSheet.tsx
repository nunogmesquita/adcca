import type { PhysicalReport } from "@/api/coachPhysical";
import { Crest } from "@/components/ui/Crest";
import { PrintSheet } from "@/components/ui/PrintSheet";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { formatLoad, formatNumber, shortDate } from "../physical/physical";

interface PhysicalReportSheetProps {
	readonly report: PhysicalReport;
	/** Today, as ISO, for the date the sheet was issued. */
	readonly issuedOn: string;
}

/** The physical report on paper: the indicators in words, the weeks' load, the tests and the injuries. */
export function PhysicalReportSheet({ report, issuedOn }: PhysicalReportSheetProps) {
	const { attendance, load } = report;
	const unit = t("coach.physical.report.unit");
	const none = t("coach.physical.report.none");
	const rows: [string, string, string][] = [
		[
			t("coach.physical.report.attendance"),
			attendance?.percent == null ? none : `${attendance.percent}%`,
			t("coach.physical.report.explain.attendance"),
		],
		[
			t("coach.physical.report.acute"),
			load ? `${formatLoad(load.acute)} ${unit}` : none,
			t("coach.physical.report.explain.acute"),
		],
		[
			t("coach.physical.report.chronic"),
			load ? `${formatLoad(load.chronicWeekly)} ${unit}` : none,
			t("coach.physical.report.explain.chronic"),
		],
		[
			t("coach.physical.report.ratio"),
			load?.ratio == null ? none : formatNumber(load.ratio),
			t("coach.physical.report.explain.ratio"),
		],
		[
			t("coach.physical.report.monotony"),
			load?.monotony == null ? none : formatNumber(load.monotony),
			t("coach.physical.report.explain.monotony"),
		],
		[
			t("coach.physical.report.strain"),
			load?.strain == null ? none : formatLoad(load.strain),
			t("coach.physical.report.explain.strain"),
		],
	];

	return (
		<PrintSheet>
			<article className="font-sans text-[10pt] leading-snug">
				<header className="flex items-center justify-between gap-6 bg-navy px-6 py-3 text-white">
					<div>
						<h1 className="font-display text-[22pt] uppercase leading-none tracking-wide">
							{t("coach.physical.report.title")}
						</h1>
						<p className="mt-1 text-[12pt]">{report.name}</p>
						<p className="text-[9pt] text-white/80">
							{t("coach.physical.report.sheetDate", { date: formatDate(issuedOn) })}
						</p>
					</div>
					<Crest className="h-14 w-auto" size={56} />
				</header>

				{load && (
					<p className="mt-3 font-semibold">{t(`coach.physical.report.flag.${load.flag}`)}</p>
				)}
				<table className="mt-2 w-full border-collapse">
					<tbody>
						{rows.map(([label, value, explain]) => (
							<tr key={label} className="break-inside-avoid border-b border-neutral-300">
								<th scope="row" className="w-[45mm] py-1 pr-2 text-justify align-top font-semibold">
									{label}
								</th>
								<td className="w-[30mm] py-1 pr-2 align-top font-display text-[13pt]">{value}</td>
								<td className="py-1 align-top text-[9pt] text-neutral-700">{explain}</td>
							</tr>
						))}
					</tbody>
				</table>

				{load && load.weeks.length > 0 && (
					<section className="mt-4 break-inside-avoid">
						<h2 className="font-display text-[12pt] uppercase tracking-wide">
							{t("coach.physical.report.charts.weekly")}
						</h2>
						<table className="mt-1 w-full border-collapse text-center">
							<thead>
								<tr>
									{load.weeks.map((w) => (
										<th
											key={w.weekStart}
											className="border-b border-neutral-400 px-1 text-[9pt] font-semibold"
										>
											{shortDate(w.weekStart)}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								<tr>
									{load.weeks.map((w) => (
										<td key={w.weekStart} className="px-1 py-1 tabular-nums">
											{formatLoad(w.load)}
										</td>
									))}
								</tr>
							</tbody>
						</table>
					</section>
				)}

				{report.metrics.length > 0 && (
					<section className="mt-4 break-inside-avoid">
						<h2 className="font-display text-[12pt] uppercase tracking-wide">
							{t("coach.physical.report.metrics")}
						</h2>
						<table className="mt-1 w-full border-collapse">
							<tbody>
								{report.metrics.map((series) => (
									<tr key={series.metricId} className="border-b border-neutral-300">
										<th
											scope="row"
											className="w-[55mm] py-1 pr-2 text-justify align-top font-semibold"
										>
											{series.unit ? `${series.name} (${series.unit})` : series.name}
										</th>
										<td className="py-1 tabular-nums">
											{series.points
												.map((p) => `${shortDate(p.date)}: ${formatNumber(p.value)}`)
												.join("  ·  ")}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</section>
				)}

				{report.injuries.length > 0 && (
					<section className="mt-4 break-inside-avoid">
						<h2 className="font-display text-[12pt] uppercase tracking-wide">
							{t("coach.physical.injuries.title")}
						</h2>
						<ul className="mt-1 space-y-0.5">
							{report.injuries.map((injury) => (
								<li key={injury.id}>
									<span className="font-semibold">
										{injury.description ?? t("coach.physical.injuries.title")}
									</span>
									{" · "}
									{injury.endedOn
										? t("coach.physical.injuries.range", {
												from: formatDate(injury.startedOn),
												to: formatDate(injury.endedOn),
											})
										: t("coach.physical.injuries.since", { date: formatDate(injury.startedOn) })}
								</li>
							))}
						</ul>
					</section>
				)}
			</article>
		</PrintSheet>
	);
}
