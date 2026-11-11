import { useState } from "react";
import type { FinancialPeriod } from "@/api/dashboard";
import { DateInput } from "@/components/form/DateInput";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";

interface PeriodFilterProps {
	period: FinancialPeriod;
	from: string;
	to: string;
	/** Available season names (e.g. "2025/2026"), newest first, for the per-season view. */
	seasons: string[];
	/** Currently selected season name when period is BY_SEASON. */
	season: string;
	onPeriodChange: (period: FinancialPeriod) => void;
	onCustomRange: (from: string, to: string) => void;
	onSeasonChange: (season: string) => void;
}

const PERIODS: { value: FinancialPeriod; label: string }[] = [
	{ value: "THIS_MONTH", label: t("admin.financial.periods.thisMonth") },
	{ value: "THIS_QUARTER", label: t("admin.financial.periods.thisQuarter") },
	{ value: "THIS_YEAR", label: t("admin.financial.periods.thisYear") },
	{ value: "LAST_YEAR", label: t("admin.financial.periods.lastYear") },
	{ value: "BY_SEASON", label: t("admin.financial.periods.bySeason") },
	{ value: "CUSTOM", label: t("admin.financial.periods.custom") },
];

export function PeriodFilter({
	period,
	from,
	to,
	seasons,
	season,
	onPeriodChange,
	onCustomRange,
	onSeasonChange,
}: Readonly<PeriodFilterProps>) {
	const [localFrom, setLocalFrom] = useState(from);
	const [localTo, setLocalTo] = useState(to);

	function handlePeriodClick(p: FinancialPeriod) {
		onPeriodChange(p);
	}

	function handleApplyCustom() {
		if (localFrom && localTo) {
			onCustomRange(localFrom, localTo);
		}
	}

	return (
		<div className="flex flex-wrap items-center gap-2">
			{/* Phones: the periods scroll sideways in one row instead of stacking into six. */}
			<div className="-mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:thin] sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
				{PERIODS.map((p) => (
					<button
						key={p.value}
						type="button"
						onClick={() => handlePeriodClick(p.value)}
						aria-pressed={period === p.value}
						className={`min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
							period === p.value
								? "bg-primary text-white"
								: "border border-border bg-surface text-on-surface-variant hover:bg-bg-light"
						}`}
					>
						{p.label}
					</button>
				))}
			</div>

			{period === "BY_SEASON" && (
				<select
					value={season}
					onChange={(e) => onSeasonChange(e.target.value)}
					className="min-h-9 rounded-lg border border-border bg-surface px-2 py-1 text-xs pointer-coarse:min-h-11 sm:ml-2"
					aria-label={t("admin.financial.periods.seasonSelectLabel")}
				>
					{seasons.length === 0 && (
						<option value="">{t("admin.financial.periods.noSeasons")}</option>
					)}
					{seasons.map((s) => (
						<option key={s} value={s}>
							{s}
						</option>
					))}
				</select>
			)}

			{period === "CUSTOM" && (
				<div className="flex flex-wrap items-center gap-2 sm:ml-2">
					<DateInput
						value={localFrom}
						onChange={(e) => setLocalFrom(e.target.value)}
						className="rounded-lg border border-border bg-surface px-2 py-1 text-xs"
						aria-label={t("common.dateFrom")}
					/>
					<span className="text-xs text-text-light">–</span>
					<DateInput
						value={localTo}
						onChange={(e) => setLocalTo(e.target.value)}
						className="rounded-lg border border-border bg-surface px-2 py-1 text-xs"
						aria-label={t("common.dateTo")}
					/>
					<Button type="button" size="sm" onClick={handleApplyCustom}>
						OK
					</Button>
				</div>
			)}
		</div>
	);
}
