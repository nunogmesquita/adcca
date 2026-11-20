import { useEffect, useState } from "react";
import { type ClubView, fetchClubView } from "@/api/clubView";
import { fetchSeasons, type Season } from "@/api/seasons";
import { SelectField } from "@/components/form/SelectField";
import { Alert, EmptyState, LoadingState, PageHeader } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { formatNumber } from "@/features/coach/physical/physical";
import { t } from "@/i18n";
import { QuarterShare } from "./QuarterShare";

/** How the formation is going across the club: aggregates per escalão, read-only. */
export function ClubViewPage() {
	const [season, setSeason] = useState<string | null>(null);
	const [seasons, setSeasons] = useState<Season[]>([]);
	const [view, setView] = useState<ClubView | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchSeasons().then(setSeasons).catch(reportRequestFailure);
	}, []);

	useEffect(() => {
		let current = true;
		fetchClubView(season)
			.then((loaded) => {
				if (!current) return;
				setView(loaded);
				setError(null);
			})
			.catch((err) => {
				if (current) setError(err instanceof Error ? err.message : t("admin.clubView.errorLoad"));
			});
		return () => {
			current = false;
		};
	}, [season]);

	const few = t("admin.clubView.fewData");
	return (
		<div className="space-y-5">
			<PageHeader title={t("admin.clubView.title")} subtitle={t("admin.clubView.subtitle")} />
			{error && <Alert>{error}</Alert>}
			{!view && !error && <LoadingState />}
			{view && (
				<>
					{seasons.length > 1 && (
						<div className="max-w-xs">
							<SelectField
								label={t("admin.clubView.season")}
								value={view.season}
								options={seasons.map((s) => ({ value: s.name, label: s.name }))}
								onChange={setSeason}
							/>
						</div>
					)}
					{view.bands.length === 0 ? (
						<EmptyState message={t("admin.clubView.empty")} />
					) : (
						<>
							<div className="overflow-x-auto rounded-xl border border-border bg-surface">
								<table className="w-full min-w-max text-sm">
									<thead className="bg-surface-container text-left text-xs text-text-light">
										<tr>
											<th
												scope="col"
												className="sticky left-0 z-10 bg-surface-container px-3 py-2 font-medium"
											>
												{t("admin.clubView.band")}
											</th>
											<th scope="col" className="px-3 py-2 font-medium">
												{t("admin.clubView.minutesShare")}
											</th>
											<th scope="col" className="px-3 py-2 text-right font-medium">
												{t("admin.clubView.prevention")}
											</th>
											<th scope="col" className="px-3 py-2 text-right font-medium">
												{t("admin.clubView.injuries")}
											</th>
											<th scope="col" className="px-3 py-2 text-right font-medium">
												{t("admin.clubView.athletes")}
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{view.bands.map((band) => (
											<tr key={band.ageBand}>
												<th
													scope="row"
													className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-medium text-on-surface"
												>
													{band.level}
												</th>
												<td className="px-3 py-2 text-text-light">
													{band.minutesShare ? <QuarterShare shares={band.minutesShare} /> : few}
												</td>
												<td className="px-3 py-2 text-right tabular-nums">
													{band.preventionPercent === null
														? few
														: t("admin.clubView.percent", {
																value: String(band.preventionPercent),
															})}
												</td>
												<td className="px-3 py-2 text-right tabular-nums">
													{band.injuriesPer1000h === null
														? few
														: formatNumber(band.injuriesPer1000h, 1)}
												</td>
												<td className="px-3 py-2 text-right tabular-nums">{band.athletes}</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
							<p className="text-xs text-text-light">{t("admin.clubView.minutesHint")}</p>
						</>
					)}
				</>
			)}
		</div>
	);
}
