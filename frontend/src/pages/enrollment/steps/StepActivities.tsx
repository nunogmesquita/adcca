import { useMemo } from "react";
import type { ActivityResponse } from "@/api/client.ts";
import { NavButtons } from "../components/NavButtons";
import { enrollmentTexts as t } from "../enrollment.texts";
import { timesOverlap } from "../enrollment.utils";

interface StepActivitiesProps {
	activities: ActivityResponse[];
	loading: boolean;
	birthYear: number | null;
	schoolYear: string;
	selectedIds: string[];
	setSelectedIds: (v: string[]) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
}

export function StepActivities({
	activities,
	loading,
	birthYear,
	schoolYear,
	selectedIds,
	setSelectedIds,
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: StepActivitiesProps) {
	const available = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = birthYear ? a.birthYears.includes(birthYear) : false;
			const matchSchool = a.schoolYears.some((sy) => sy.key === schoolYear);
			return matchBirth || matchSchool;
		});
	}, [activities, birthYear, schoolYear]);

	const conflicts = useMemo(() => {
		const selected = available.filter((a) => selectedIds.includes(a.id));
		const warnings: string[] = [];
		for (let i = 0; i < selected.length; i++) {
			for (let j = i + 1; j < selected.length; j++) {
				const a = selected[i];
				const b = selected[j];
				if (!a || !b) continue;
				for (const slotA of a.schedule) {
					for (const slotB of b.schedule) {
						if (
							slotA.weekdayKey === slotB.weekdayKey &&
							timesOverlap(slotA.startTime, slotA.endTime, slotB.startTime, slotB.endTime)
						) {
							warnings.push(
								`"${a.sport} - ${a.level}" e "${b.sport} - ${b.level}" têm horários sobrepostos (${slotA.weekday}).`,
							);
						}
					}
				}
			}
		}
		return warnings;
	}, [available, selectedIds]);

	function toggleActivity(id: string) {
		setSelectedIds(
			selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id],
		);
	}

	if (loading)
		return <div className="py-10 text-center text-text-light">{t.stepActivities.loading}</div>;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t.stepActivities.title}
			</h2>
			<p className="text-sm text-text-light">
				{t.stepActivities.subtitle(athleteGender, athleteName, available.length)}
			</p>
			<p className="mb-3 text-xs italic font-semibold text-text-light">
				{t.stepActivities.discountNote}
			</p>

			{conflicts.length > 0 && (
				<div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
					<div className="mb-1 flex items-center gap-2 text-sm font-semibold text-amber-800">
						⚠️ {t.stepActivities.conflictTitle}
					</div>
					<ul className="space-y-1 text-xs text-amber-700">
						{conflicts.map((c) => (
							<li key={c}>{c}</li>
						))}
					</ul>
				</div>
			)}

			<div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
				{available.map((activity) => {
					const isSelected = selectedIds.includes(activity.id);
					const scheduleText = activity.schedule
						.map((s) => `${s.weekday} ${s.startTime}-${s.endTime}`)
						.join(" | ");
					return (
						<button
							key={activity.id}
							type="button"
							onClick={() => toggleActivity(activity.id)}
							className={`w-full rounded-lg border-2 p-4 text-left transition ${isSelected ? "border-primary bg-primary/5" : "border-border bg-white hover:border-primary/50"}`}
						>
							<div className="flex items-center justify-between">
								<div>
									<div className="font-heading text-base font-semibold text-gray-800">
										{activity.programKey === "HOOPI"
											? `Projeto Hoopi - ${activity.sport}`
											: activity.sport}
									</div>
									<div className="mt-0.5 text-xs font-medium text-secondary">{activity.level}</div>
									<div className="mt-1 text-xs text-text-light">{scheduleText}</div>
									<div className="mt-0.5 text-xs text-text-light">
										{activity.location} · {activity.price} EUR/mês
									</div>
								</div>
								<div
									className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${isSelected ? "border-primary bg-primary text-white" : "border-border"}`}
								>
									{isSelected && <span className="text-xs">✓</span>}
								</div>
							</div>
						</button>
					);
				})}
			</div>

			{available.length === 0 && (
				<div className="rounded-lg bg-bg-light p-6 text-center text-sm text-text-light">
					{t.stepActivities.noActivities}
				</div>
			)}
			<NavButtons onBack={onBack} onNext={onNext} canProceed={selectedIds.length > 0} />
		</div>
	);
}
