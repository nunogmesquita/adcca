import { useMemo } from "react";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface StepFeriasSummaryProps {
	childName: string;
	childBirthDate: string;
	isAdccaAthlete: boolean;
	parentName: string;
	parentEmail: string;
	edition: FeriasDesportivasEdition | null;
	selectedDays: string[];
	observations: string;
	setObservations: (v: string) => void;
	submitting: boolean;
	submitError: string | null;
	onBack: () => void;
	onSubmit: () => void;
}

function getISOWeekNumber(dateStr: string): number {
	const date = new Date(dateStr);
	const temp = new Date(date.valueOf());
	temp.setDate(temp.getDate() + 3 - ((temp.getDay() + 6) % 7));
	const week1 = new Date(temp.getFullYear(), 0, 4);
	return (
		1 +
		Math.round(((temp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
	);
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

function formatDayShort(dateStr: string): string {
	const date = new Date(dateStr);
	return date.toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
}

export function StepFeriasSummary({
	childName,
	childBirthDate,
	isAdccaAthlete,
	parentName,
	parentEmail,
	edition,
	selectedDays,
	observations,
	setObservations,
	submitting,
	submitError,
	onBack,
	onSubmit,
}: Readonly<StepFeriasSummaryProps>) {
	const pricing = useMemo(() => {
		if (!edition || selectedDays.length === 0)
			return { total: 0, fullWeeks: 0, individualDays: 0, dayPrice: 0, weekPrice: 0 };

		const dayPrice = isAdccaAthlete
			? (edition.pricePerDayAthlete ?? 0)
			: (edition.pricePerDayNonAthlete ?? 0);
		const weekPrice = isAdccaAthlete
			? (edition.pricePerWeekAthlete ?? 0)
			: (edition.pricePerWeekNonAthlete ?? 0);

		const allWeekdays = getWeekdaysInRange(edition.startDate, edition.endDate);
		const daysByWeek = new Map<number, string[]>();
		for (const day of allWeekdays) {
			const wn = getISOWeekNumber(day);
			if (!daysByWeek.has(wn)) daysByWeek.set(wn, []);
			daysByWeek.get(wn)?.push(day);
		}

		let total = 0;
		let fullWeeks = 0;
		let individualDays = 0;

		for (const [, weekDays] of daysByWeek) {
			const selectedInWeek = weekDays.filter((d) => selectedDays.includes(d));
			if (selectedInWeek.length === 0) continue;
			if (selectedInWeek.length === weekDays.length && weekDays.length === 5) {
				total += weekPrice;
				fullWeeks++;
			} else {
				total += selectedInWeek.length * dayPrice;
				individualDays += selectedInWeek.length;
			}
		}

		return { total, fullWeeks, individualDays, dayPrice, weekPrice };
	}, [edition, selectedDays, isAdccaAthlete]);

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.stepSummary.title")}
			</h2>

			<div className="space-y-3 rounded-lg border border-border bg-white p-4">
				<SummaryRow label={t("ferias.stepSummary.child")} value={childName} />
				<SummaryRow label={t("ferias.stepSummary.birthDate")} value={childBirthDate} />
				<SummaryRow
					label={t("ferias.stepSummary.adccaAthlete")}
					value={isAdccaAthlete ? t("common.yes") : t("common.no")}
				/>
				<SummaryRow
					label={t("ferias.stepSummary.guardian")}
					value={parentName ? `${parentName} (${parentEmail})` : "-"}
				/>
				<SummaryRow label={t("ferias.stepSummary.edition")} value={edition?.name ?? ""} />

				<div className="border-t border-border pt-3">
					<p className="text-xs font-semibold text-gray-700 uppercase mb-2">
						Dias selecionados ({selectedDays.length})
					</p>
					<div className="flex flex-wrap gap-1.5 mb-3">
						{selectedDays.map((day) => (
							<span
								key={day}
								className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
							>
								{formatDayShort(day)}
							</span>
						))}
					</div>

					{pricing.fullWeeks > 0 && (
						<div className="flex justify-between text-sm">
							<span>{pricing.fullWeeks} semana(s) completa(s)</span>
							<span>{(pricing.fullWeeks * pricing.weekPrice).toFixed(2)} EUR</span>
						</div>
					)}
					{pricing.individualDays > 0 && (
						<div className="flex justify-between text-sm">
							<span>{pricing.individualDays} dia(s) avulso(s)</span>
							<span>{(pricing.individualDays * pricing.dayPrice).toFixed(2)} EUR</span>
						</div>
					)}
				</div>

				<div className="border-t border-border pt-3 flex justify-between text-base font-semibold">
					<span>{t("ferias.stepSummary.totalLabel")}</span>
					<span>{pricing.total.toFixed(2)} EUR</span>
				</div>
			</div>

			<div>
				<label className="text-xs font-medium text-text-light block mb-1">
					<span>
						{t("common.observations")} ({t("common.optional")})
					</span>
					<textarea
						value={observations}
						onChange={(e) => setObservations(e.target.value)}
						rows={3}
						className="mt-1 w-full rounded border border-border bg-white px-3 py-2 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none"
					/>
				</label>
			</div>

			{submitError && <p className="text-sm text-red-600">{submitError}</p>}

			<div className="flex items-center justify-between pt-4">
				<Button variant="ghost" onClick={onBack}>
					{t("common.back")}
				</Button>
				<Button
					onClick={onSubmit}
					loading={submitting}
					loadingText={t("ferias.stepSummary.submitting")}
				>
					{t("ferias.stepSummary.submitButton")}
				</Button>
			</div>
		</div>
	);
}

function SummaryRow({ label, value }: Readonly<{ label: string; value: string }>) {
	return (
		<div className="flex justify-between text-sm">
			<span className="text-text-light">{label}</span>
			<span className="text-gray-800 font-medium">{value}</span>
		</div>
	);
}
