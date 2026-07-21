import { useMemo } from "react";
import type { ActivityGroupResponse } from "@/api/client.ts";
import { locationLabel, sportLabel, weekdayLabel } from "@/data/constants.ts";
import { NavButtons } from "../components/NavButtons";
import { enrollmentTexts as t } from "../enrollment.texts";

interface StepActivitiesProps {
	activities: ActivityGroupResponse[];
	loading: boolean;
	birthYear: number | null;
	schoolYear: string;
	selections: { sport: string; levelGroup: string }[];
	setSelections: (v: { sport: string; levelGroup: string }[]) => void;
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
	selections,
	setSelections,
	athleteName,
	athleteGender,
	onBack,
	onNext,
}: StepActivitiesProps) {
	const available = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = birthYear ? a.birthYears.includes(birthYear) : false;
			const matchSchool = a.schoolYears.includes(schoolYear);
			return matchBirth || matchSchool;
		});
	}, [activities, birthYear, schoolYear]);

	function isSelected(activity: ActivityGroupResponse): boolean {
		return selections.some(
			(s) => s.sport === activity.sport && s.levelGroup === activity.levelGroup,
		);
	}

	function toggleActivity(activity: ActivityGroupResponse) {
		const key = { sport: activity.sport, levelGroup: activity.levelGroup };
		if (isSelected(activity)) {
			setSelections(
				selections.filter((s) => !(s.sport === key.sport && s.levelGroup === key.levelGroup)),
			);
		} else {
			setSelections([...selections, key]);
		}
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

			<div className="max-h-[400px] space-y-3 overflow-y-auto pr-2">
				{available.map((activity) => {
					const selected = isSelected(activity);
					return (
						<button
							key={`${activity.sport}-${activity.levelGroup}`}
							type="button"
							onClick={() => toggleActivity(activity)}
							className={`cursor-pointer w-full rounded-lg border-2 p-4 text-left transition ${selected ? "border-primary bg-primary/5" : "border-border bg-white hover:border-primary/50"}`}
						>
							<div className="flex items-center justify-between">
								<div>
									<div className="font-heading text-base font-semibold text-gray-800">
										{activity.program === "HOOPI"
											? `Projeto Hoopi - ${sportLabel(activity.sport)}`
											: sportLabel(activity.sport)}
									</div>
									<div className="mt-0.5 text-xs font-medium text-secondary">
										{activity.levelDisplayName}
									</div>
									<div className="mt-2 space-y-1">
										{activity.scheduleOptions.map((option) => (
											<div
												key={`${activity.sport}-${activity.levelGroup}-${option.slots.map((s) => `${s.weekday}${s.startTime}`).join(",")}`}
												className="text-xs text-text-light"
											>
												{option.slots
													.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
													.join(" | ")}
											</div>
										))}
									</div>
									<div className="mt-1 text-xs text-text-light">
										{locationLabel(activity.location)} · {activity.price} EUR/mês
									</div>
								</div>
								<div
									className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${selected ? "border-primary bg-primary text-white" : "border-border"}`}
								>
									{selected && <span className="text-xs">✓</span>}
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
			<NavButtons onBack={onBack} onNext={onNext} canProceed={selections.length > 0} />
		</div>
	);
}
