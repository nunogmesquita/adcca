import { useMemo } from "react";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { NavButtons } from "@/components/form";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";

interface StepDaySelectProps {
	editions: FeriasDesportivasEdition[];
	isAdccaAthlete: boolean;
	selectedEditionId: string | null;
	setSelectedEditionId: (v: string) => void;
	selectedDays: string[];
	setSelectedDays: (v: string[]) => void;
	onBack: () => void;
	onNext: () => void;
}

interface WeekGroup {
	weekLabel: string;
	days: { date: string; programName: string | null; dayLabel: string }[];
}

function getWeekdaysInRange(startDate: string, endDate: string): string[] {
	const start = new Date(startDate);
	const end = new Date(endDate);
	const days: string[] = [];
	const current = new Date(start);
	while (current <= end) {
		const dow = current.getDay();
		if (dow >= 1 && dow <= 5) {
			days.push(current.toISOString().slice(0, 10));
		}
		current.setDate(current.getDate() + 1);
	}
	return days;
}

function getISOWeekNumber(dateStr: string): number {
	const date = new Date(dateStr);
	const temp = new Date(date.valueOf());
	temp.setDate(temp.getDate() + 3 - ((temp.getDay() + 6) % 7));
	const week1 = new Date(temp.getFullYear(), 0, 4);
	return 1 + Math.round(((temp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
}

function formatDayLabel(dateStr: string): string {
	const date = new Date(dateStr);
	const weekday = date.toLocaleDateString("pt-PT", { weekday: "short" });
	const day = date.getDate();
	const month = date.toLocaleDateString("pt-PT", { month: "short" });
	return `${weekday}, ${day} ${month}`;
}

function formatWeekLabel(days: string[]): string {
	if (days.length === 0) return "";
	const first = new Date(days[0]!);
	const last = new Date(days[days.length - 1]!);
	const fDay = first.getDate();
	const lDay = last.getDate();
	const month = first.toLocaleDateString("pt-PT", { month: "short" });
	return `Semana ${fDay}–${lDay} ${month}`;
}

export function StepDaySelect({
	editions,
	isAdccaAthlete,
	selectedEditionId,
	setSelectedEditionId,
	selectedDays,
	setSelectedDays,
	onBack,
	onNext,
}: Readonly<StepDaySelectProps>) {
	const selectedEdition = editions.find((e) => e.id === selectedEditionId);

	// Build week groups from the edition's date range
	const weekGroups: WeekGroup[] = useMemo(() => {
		if (!selectedEdition) return [];
		const allWeekdays = getWeekdaysInRange(selectedEdition.startDate, selectedEdition.endDate);
		const programMap = new Map(
			(selectedEdition.dailyPrograms ?? []).map((dp) => [dp.date, dp.programName]),
		);

		const groups: Map<number, WeekGroup> = new Map();
		for (const date of allWeekdays) {
			const weekNum = getISOWeekNumber(date);
			if (!groups.has(weekNum)) {
				groups.set(weekNum, { weekLabel: "", days: [] });
			}
			groups.get(weekNum)!.days.push({
				date,
				programName: programMap.get(date) ?? null,
				dayLabel: formatDayLabel(date),
			});
		}

		// Set week labels
		for (const group of groups.values()) {
			group.weekLabel = formatWeekLabel(group.days.map((d) => d.date));
		}

		return [...groups.values()];
	}, [selectedEdition]);

	// Pricing calculation
	const pricing = useMemo(() => {
		if (!selectedEdition || selectedDays.length === 0) return null;

		const dayPrice = isAdccaAthlete
			? (selectedEdition.pricePerDayAthlete ?? 0)
			: (selectedEdition.pricePerDayNonAthlete ?? 0);
		const weekPrice = isAdccaAthlete
			? (selectedEdition.pricePerWeekAthlete ?? 0)
			: (selectedEdition.pricePerWeekNonAthlete ?? 0);

		let total = 0;
		let fullWeeks = 0;
		let individualDays = 0;

		for (const group of weekGroups) {
			const weekDates = group.days.map((d) => d.date);
			const selectedInWeek = weekDates.filter((d) => selectedDays.includes(d));
			if (selectedInWeek.length === weekDates.length && weekDates.length === 5) {
				total += weekPrice;
				fullWeeks++;
			} else {
				total += selectedInWeek.length * dayPrice;
				individualDays += selectedInWeek.length;
			}
		}

		return { total, fullWeeks, individualDays, dayPrice, weekPrice };
	}, [selectedEdition, selectedDays, isAdccaAthlete, weekGroups]);

	function handleEditionSelect(editionId: string) {
		setSelectedEditionId(editionId);
		setSelectedDays([]);
	}

	function toggleDay(date: string) {
		setSelectedDays(
			selectedDays.includes(date)
				? selectedDays.filter((d) => d !== date)
				: [...selectedDays, date].sort(),
		);
	}

	function toggleWeek(weekDays: string[]) {
		const allSelected = weekDays.every((d) => selectedDays.includes(d));
		if (allSelected) {
			setSelectedDays(selectedDays.filter((d) => !weekDays.includes(d)));
		} else {
			const merged = new Set([...selectedDays, ...weekDays]);
			setSelectedDays([...merged].sort());
		}
	}

	const canProceed = selectedEditionId !== null && selectedDays.length > 0;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.stepEdition.title")}
			</h2>
			<p className="text-sm text-text-light">{t("ferias.stepEdition.subtitle")}</p>

			{editions.length === 0 && (
				<EmptyState variant="card" message={t("ferias.stepEdition.closed")} />
			)}

			{/* Edition selection cards */}
			<div className="space-y-3">
				{editions.map((edition) => (
					<button
						key={edition.id}
						type="button"
						onClick={() => handleEditionSelect(edition.id)}
						className={`w-full rounded-lg border-2 p-4 text-left transition cursor-pointer ${
							selectedEditionId === edition.id
								? "border-primary bg-primary/5"
								: "border-border bg-white hover:border-primary/50"
						}`}
					>
						<div className="font-heading text-base font-semibold text-gray-800">
							{edition.name}
						</div>
						<div className="mt-1 text-xs text-text-light">
							{edition.startDate} — {edition.endDate}
						</div>
						{edition.maxCapacity && (
							<div className="mt-1 text-xs text-secondary">
								{t("ferias.stepEdition.spotsRemaining", {
									count: edition.maxCapacity - edition.enrollmentCount,
								})}
							</div>
						)}
					</button>
				))}
			</div>

			{/* Day selection calendar grid */}
			{selectedEdition && weekGroups.length > 0 && (
				<div className="mt-4 space-y-4 rounded-lg border border-border bg-white p-4">
					<h3 className="text-sm font-semibold text-gray-700">Selecione os dias</h3>
					<p className="text-xs text-text-light">
						Selecione os dias pretendidos. Ao selecionar todos os dias de uma semana, aplica-se o
						preço semanal.
					</p>

					{weekGroups.map((group) => {
						const weekDates = group.days.map((d) => d.date);
						const allWeekSelected = weekDates.every((d) => selectedDays.includes(d));
						const isFullWeekPossible = weekDates.length === 5;

						return (
							<div key={group.weekLabel} className="space-y-1">
								{/* Week header with select-all */}
								<div className="flex items-center gap-2 rounded bg-gray-50 px-3 py-2">
									{isFullWeekPossible && (
										<input
											type="checkbox"
											checked={allWeekSelected}
											onChange={() => toggleWeek(weekDates)}
											className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
										/>
									)}
									<span className="text-sm font-medium text-gray-700">
										{group.weekLabel}
									</span>
									{isFullWeekPossible && allWeekSelected && pricing && (
										<span className="ml-auto text-xs font-medium text-green-700">
											{pricing.weekPrice.toFixed(2)} EUR (semana)
										</span>
									)}
								</div>

								{/* Individual days */}
								{group.days.map((day) => (
									<label
										key={day.date}
										className="flex cursor-pointer items-center gap-3 rounded px-3 py-1.5 hover:bg-gray-50"
									>
										<input
											type="checkbox"
											checked={selectedDays.includes(day.date)}
											onChange={() => toggleDay(day.date)}
											className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
										/>
										<span className="w-36 text-sm text-gray-800">{day.dayLabel}</span>
										<span className="text-xs text-text-light">
											{day.programName ?? "Por definir"}
										</span>
									</label>
								))}
							</div>
						);
					})}

					{/* Pricing summary */}
					{pricing && pricing.total > 0 && (
						<div className="border-t border-border pt-3 space-y-1">
							{pricing.fullWeeks > 0 && (
								<div className="flex justify-between text-sm text-gray-700">
									<span>
										{pricing.fullWeeks} semana(s) completa(s)
									</span>
									<span>{(pricing.fullWeeks * pricing.weekPrice).toFixed(2)} EUR</span>
								</div>
							)}
							{pricing.individualDays > 0 && (
								<div className="flex justify-between text-sm text-gray-700">
									<span>
										{pricing.individualDays} dia(s) avulso(s)
									</span>
									<span>
										{(pricing.individualDays * pricing.dayPrice).toFixed(2)} EUR
									</span>
								</div>
							)}
							<div className="flex justify-between text-base font-semibold text-gray-800 pt-1">
								<span>{t("common.total")}</span>
								<span>{pricing.total.toFixed(2)} EUR</span>
							</div>
						</div>
					)}
				</div>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onNext}
				canProceed={canProceed}
				hideNext={editions.length === 0}
			/>
		</div>
	);
}
