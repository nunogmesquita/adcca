import { useMemo, useState } from "react";
import type { ActivityGroupResponse } from "@/api/client.ts";
import { NavButtons } from "@/components/form";
import { Button, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { weekdayLabel } from "@/data/constants.ts";
import { t } from "@/i18n";
import { timesOverlap } from "@/utils/validation.ts";

// --- Types ---

interface ConflictInfo {
	incoming: ActivityGroupResponse;
	existing: ActivityGroupResponse;
	weekday: string;
	startTime: string;
	endTime: string;
}

interface StepActivitiesProps {
	activities: ActivityGroupResponse[];
	loading: boolean;
	birthYear: number | null;
	schoolYear: string;
	selections: { sport: string; level: string }[];
	setSelections: (v: { sport: string; level: string }[]) => void;
	athleteName: string;
	athleteGender: string;
	onBack: () => void;
	onNext: () => void;
	enrolledActivities?: ActivityGroupResponse[];
}

// --- Helpers ---

interface FlatSlot {
	weekday: string;
	startTime: string;
	endTime: string;
	activity: ActivityGroupResponse;
}

function flattenSlots(activities: ActivityGroupResponse[]): FlatSlot[] {
	return activities.flatMap((activity) =>
		activity.scheduleOptions.flatMap((option) =>
			option.slots.map((slot) => ({ ...slot, activity })),
		),
	);
}

function findConflict(
	incoming: ActivityGroupResponse,
	selectedActivities: ActivityGroupResponse[],
): ConflictInfo | null {
	const existingSlots = flattenSlots(selectedActivities);
	const incomingSlots = flattenSlots([incoming]);

	for (const inSlot of incomingSlots) {
		for (const exSlot of existingSlots) {
			if (
				inSlot.weekday === exSlot.weekday &&
				timesOverlap(inSlot.startTime, inSlot.endTime, exSlot.startTime, exSlot.endTime)
			) {
				return {
					incoming,
					existing: exSlot.activity,
					weekday: exSlot.weekday,
					startTime: inSlot.startTime,
					endTime: inSlot.endTime,
				};
			}
		}
	}
	return null;
}

// --- Sub-components ---

function ActivityCard({
	activity,
	selected,
	onToggle,
}: Readonly<{ activity: ActivityGroupResponse; selected: boolean; onToggle: () => void }>) {
	const label =
		activity.program === "Hoopi"
			? t("pages.schedules.hoopiPrefix", { sport: activity.sport })
			: activity.sport;

	return (
		<button
			type="button"
			onClick={onToggle}
			className={`cursor-pointer w-full rounded-lg border-2 p-4 text-left transition ${selected ? "border-primary bg-primary/5" : "border-border bg-white hover:border-primary/50"}`}
		>
			<div className="flex items-center justify-between">
				<div>
					<div className="font-heading text-base font-semibold text-gray-800">{label}</div>
					<div className="mt-0.5 text-xs font-medium text-secondary">
						{activity.levelDisplayName}
					</div>
					<div className="mt-2 space-y-1">
						{activity.scheduleOptions.map((option) => {
							const optionKey = option.slots.map((s) => `${s.weekday}${s.startTime}`).join(",");
							return (
								<div
									key={`${activity.sport}-${activity.level}-${optionKey}`}
									className="text-xs text-text-light"
								>
									{option.slots
										.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
										.join(" | ")}
								</div>
							);
						})}
					</div>
					<div className="mt-1 text-xs text-text-light">
						{activity.location} · {t("common.pricePerMonth", { price: String(activity.price) })}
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
}

function EnrolledActivityCard({ activity }: Readonly<{ activity: ActivityGroupResponse }>) {
	const label =
		activity.program === "Hoopi"
			? t("pages.schedules.hoopiPrefix", { sport: activity.sport })
			: activity.sport;

	return (
		<div className="w-full rounded-lg border-2 border-border bg-gray-50 p-4 text-left opacity-60">
			<div className="flex items-center justify-between">
				<div>
					<div className="font-heading text-base font-semibold text-gray-500">{label}</div>
					<div className="mt-0.5 text-xs font-medium text-gray-400">
						{activity.levelDisplayName}
					</div>
					<div className="mt-2 space-y-1">
						{activity.scheduleOptions.map((option) => {
							const optionKey = option.slots.map((s) => `${s.weekday}${s.startTime}`).join(",");
							return (
								<div
									key={`${activity.sport}-${activity.level}-${optionKey}`}
									className="text-xs text-gray-400"
								>
									{option.slots
										.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
										.join(" | ")}
								</div>
							);
						})}
					</div>
					<div className="mt-1 text-xs text-gray-400">
						{activity.location} · {t("common.pricePerMonth", { price: String(activity.price) })}
					</div>
				</div>
				<div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-gray-300 bg-gray-300 text-white">
					<span className="text-xs">✓</span>
				</div>
			</div>
		</div>
	);
}

function ConflictDialog({
	conflict,
	onConfirm,
	onCancel,
}: Readonly<{ conflict: ConflictInfo | null; onConfirm: () => void; onCancel: () => void }>) {
	return (
		<Dialog
			open={conflict !== null}
			onClose={onCancel}
			title={t("enrollment.stepActivities.conflictTitle")}
			maxWidth="max-w-md"
		>
			{conflict && (
				<>
					<p className="text-sm text-text-light">
						{t("enrollment.stepActivities.conflictMessage", {
							incoming: conflict.incoming.levelDisplayName
								? `${conflict.incoming.sport} (${conflict.incoming.levelDisplayName})`
								: conflict.incoming.sport,
							existing: conflict.existing.levelDisplayName
								? `${conflict.existing.sport} (${conflict.existing.levelDisplayName})`
								: conflict.existing.sport,
							schedule: `${weekdayLabel(conflict.weekday)} ${conflict.startTime}-${conflict.endTime}`,
						})}
					</p>
					<p className="mt-2 text-sm text-text-light">
						{t("enrollment.stepActivities.conflictQuestion")}
					</p>
					<DialogFooter>
						<Button variant="ghost" onClick={onCancel}>
							{t("common.cancel")}
						</Button>
						<Button onClick={onConfirm}>{t("common.confirm")}</Button>
					</DialogFooter>
				</>
			)}
		</Dialog>
	);
}

// --- Main component ---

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
	enrolledActivities,
}: Readonly<StepActivitiesProps>) {
	const [conflict, setConflict] = useState<ConflictInfo | null>(null);

	const available = useMemo(() => {
		return activities.filter((a) => {
			const matchBirth = birthYear ? a.birthYears.includes(birthYear) : false;
			const matchSchool = a.schoolYears.includes(schoolYear);
			return matchBirth || matchSchool;
		});
	}, [activities, birthYear, schoolYear]);

	const selectedActivities = useMemo(
		() =>
			available.filter((a) => selections.some((s) => s.sport === a.sport && s.level === a.level)),
		[available, selections],
	);

	function isSelected(activity: ActivityGroupResponse): boolean {
		return selections.some((s) => s.sport === activity.sport && s.level === activity.level);
	}

	function toggleActivity(activity: ActivityGroupResponse) {
		const key = { sport: activity.sport, level: activity.level };
		if (isSelected(activity)) {
			setSelections(selections.filter((s) => !(s.sport === key.sport && s.level === key.level)));
		} else {
			const detected = findConflict(activity, selectedActivities);
			if (detected) {
				setConflict(detected);
			} else {
				setSelections([...selections, key]);
			}
		}
	}

	function confirmConflict() {
		if (conflict) {
			const key = { sport: conflict.incoming.sport, level: conflict.incoming.level };
			setSelections([...selections, key]);
			setConflict(null);
		}
	}

	if (loading)
		return <div className="py-10 text-center text-text-light">{t("common.loading")}</div>;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("enrollment.stepActivities.title")}
			</h2>
			<p className="text-sm text-text-light">
				{t("enrollment.stepActivities.subtitle", {
					article: athleteGender === "M" ? "o" : "a",
					name: athleteName,
					count: available.length,
				})}{" "}
				<span className="text-primary">*</span>
			</p>
			<p className="mb-3 text-xs italic font-semibold text-text-light">
				{t("enrollment.stepActivities.discountNote")}
			</p>

			<div className="max-h-100 space-y-3 overflow-y-auto pr-2">
				{enrolledActivities &&
					enrolledActivities.length > 0 &&
					enrolledActivities.map((activity) => (
						<EnrolledActivityCard
							key={`enrolled-${activity.sport}-${activity.level}`}
							activity={activity}
						/>
					))}
				{available.map((activity) => (
					<ActivityCard
						key={`${activity.sport}-${activity.level}`}
						activity={activity}
						selected={isSelected(activity)}
						onToggle={() => toggleActivity(activity)}
					/>
				))}
			</div>

			{available.length === 0 && (
				<EmptyState variant="card" message={t("enrollment.stepActivities.noActivities")} />
			)}

			<NavButtons onBack={onBack} onNext={onNext} canProceed={selections.length > 0} />

			<ConflictDialog
				conflict={conflict}
				onConfirm={confirmConflict}
				onCancel={() => setConflict(null)}
			/>
		</div>
	);
}
