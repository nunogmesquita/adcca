import { useState } from "react";
import type { FinancialPeriod } from "@/api/dashboard";
import { t } from "@/i18n";

interface PeriodFilterProps {
	period: FinancialPeriod;
	from: string;
	to: string;
	onPeriodChange: (period: FinancialPeriod) => void;
	onCustomRange: (from: string, to: string) => void;
}

const PERIODS: { value: FinancialPeriod; label: string }[] = [
	{ value: "THIS_MONTH", label: t("admin.financial.periods.thisMonth") },
	{ value: "THIS_QUARTER", label: t("admin.financial.periods.thisQuarter") },
	{ value: "THIS_YEAR", label: t("admin.financial.periods.thisYear") },
	{ value: "LAST_YEAR", label: t("admin.financial.periods.lastYear") },
	{ value: "CUSTOM", label: t("admin.financial.periods.custom") },
];

export function PeriodFilter({
	period,
	from,
	to,
	onPeriodChange,
	onCustomRange,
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
			{PERIODS.map((p) => (
				<button
					key={p.value}
					type="button"
					onClick={() => handlePeriodClick(p.value)}
					className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
						period === p.value
							? "bg-primary text-white"
							: "border border-border bg-surface text-on-surface-variant hover:bg-bg-light"
					}`}
				>
					{p.label}
				</button>
			))}

			{period === "CUSTOM" && (
				<div className="flex items-center gap-2 ml-2">
					<input
						type="date"
						value={localFrom}
						onChange={(e) => setLocalFrom(e.target.value)}
						className="rounded-lg border border-border px-2 py-1 text-xs"
						aria-label={t("common.dateFrom")}
					/>
					<span className="text-xs text-text-light">–</span>
					<input
						type="date"
						value={localTo}
						onChange={(e) => setLocalTo(e.target.value)}
						className="rounded-lg border border-border px-2 py-1 text-xs"
						aria-label={t("common.dateTo")}
					/>
					<button
						type="button"
						onClick={handleApplyCustom}
						className="cursor-pointer rounded-lg bg-primary px-3 py-1 text-xs font-medium text-white"
					>
						OK
					</button>
				</div>
			)}
		</div>
	);
}
