import { type ReactNode, useMemo, useState } from "react";
import type { ActivityGroupResponse } from "@/api/client.ts";
import { FormStep, NavButtons, useFormStep } from "@/components/form";
import { Button, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { weekdayLabel } from "@/data/constants.ts";
import { t } from "@/i18n";
import { timesOverlap } from "@/utils/validation";

// --- Types ---

interface ConflictInfo {
	incoming: ActivityGroupResponse;
	existing: ActivityGroupResponse;
	weekday: string;
	startTime: string;
	endTime: string;
}

interface EnrolledActivityInfo {
	activity: ActivityGroupResponse;
	status: "ACTIVE" | "WAITLISTED";
	waitlistRank: number | null;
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
	enrolledActivities?: EnrolledActivityInfo[];
	removals?: { sport: string; level: string }[];
	setRemovals?: (v: { sport: string; level: string }[]) => void;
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

function ActivityScheduleDetails({ activity }: Readonly<{ activity: ActivityGroupResponse }>) {
	return (
		<>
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
		</>
	);
}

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
			aria-pressed={selected}
			className={`w-full cursor-pointer border-2 p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-primary bg-primary/5" : "border-outline bg-surface hover:border-primary/50"}`}
		>
			<div className="flex items-center justify-between gap-4">
				<div>
					<div className="text-headline-sm text-on-surface">{label}</div>
					<div className="mt-0.5 text-xs font-medium text-secondary-ink">
						{activity.levelDisplayName}
					</div>
					<ActivityScheduleDetails activity={activity} />
				</div>
				<span
					aria-hidden="true"
					className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 ${selected ? "border-primary bg-primary text-white" : "border-outline"}`}
				>
					{selected && <span className="material-symbols-outlined text-[20px]">check</span>}
				</span>
			</div>
		</button>
	);
}

function EnrolledActivityCard({
	info,
	markedForRemoval,
	onToggle,
}: Readonly<{ info: EnrolledActivityInfo; markedForRemoval: boolean; onToggle: () => void }>) {
	const { activity, status, waitlistRank } = info;
	const label =
		activity.program === "Hoopi"
			? t("pages.schedules.hoopiPrefix", { sport: activity.sport })
			: activity.sport;

	const containerClass = markedForRemoval
		? "border-red-400 bg-red-50"
		: "border-border bg-white hover:border-red-300";

	return (
		<button
			type="button"
			onClick={onToggle}
			className={`cursor-pointer w-full rounded-lg border-2 p-4 text-left transition ${containerClass}`}
		>
			<div className="flex items-center justify-between">
				<div>
					<div className="flex items-center gap-2">
						<span
							className={`font-heading text-base font-semibold text-gray-800 ${markedForRemoval ? "line-through" : ""}`}
						>
							{label}
						</span>
						{status === "WAITLISTED" && (
							<span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
								{t("enrollment.addActivity.waitlistBadge")}
								{waitlistRank != null
									? ` · ${t("enrollment.addActivity.waitlistRank", { rank: String(waitlistRank) })}`
									: ""}
							</span>
						)}
					</div>
					<div className="mt-0.5 text-xs font-medium text-secondary-ink">
						{activity.levelDisplayName}
					</div>
					<ActivityScheduleDetails activity={activity} />
					{markedForRemoval && (
						<div className="mt-1 text-xs font-semibold text-red-600">
							{t("enrollment.addActivity.markedForRemoval")}
						</div>
					)}
				</div>
				<div
					className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${markedForRemoval ? "border-red-500 bg-red-500 text-white" : "border-border"}`}
				>
					<span className="text-xs">{markedForRemoval ? "✕" : "✓"}</span>
				</div>
			</div>
		</button>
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
	removals = [],
	setRemovals,
}: Readonly<StepActivitiesProps>) {
	const [conflict, setConflict] = useState<ConflictInfo | null>(null);

	function isMarkedForRemoval(info: EnrolledActivityInfo): boolean {
		return removals.some((r) => r.sport === info.activity.sport && r.level === info.activity.level);
	}

	function toggleRemoval(info: EnrolledActivityInfo) {
		if (!setRemovals) return;
		const key = { sport: info.activity.sport, level: info.activity.level };
		if (isMarkedForRemoval(info)) {
			setRemovals(removals.filter((r) => !(r.sport === key.sport && r.level === key.level)));
		} else {
			setRemovals([...removals, key]);
		}
	}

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

	const nothingChosen = selections.length === 0 && removals.length === 0;

	return (
		<FormStep
			title={t("enrollment.stepActivities.title")}
			subtitle={t("enrollment.stepActivities.subtitle", {
				article: athleteGender === "M" ? "o" : "a",
				name: athleteName,
				count: available.length,
			})}
		>
			<p className="text-body-sm -mt-3 text-text-muted">
				{t("enrollment.stepActivities.discountNote")}
			</p>

			{enrolledActivities && enrolledActivities.length > 0 && (
				<div className="space-y-2">
					<h3 className="font-heading text-sm font-semibold text-gray-700">
						{t("enrollment.addActivity.enrolledTitle")}
					</h3>
					<p className="text-xs text-text-light">{t("enrollment.addActivity.enrolledHint")}</p>
					<div className="space-y-3">
						{enrolledActivities.map((info) => (
							<EnrolledActivityCard
								key={`enrolled-${info.activity.sport}-${info.activity.level}`}
								info={info}
								markedForRemoval={isMarkedForRemoval(info)}
								onToggle={() => toggleRemoval(info)}
							/>
						))}
					</div>
				</div>
			)}

			<ChooseActivity missing={nothingChosen}>
				{available.map((activity) => (
					<ActivityCard
						key={`${activity.sport}-${activity.level}`}
						activity={activity}
						selected={isSelected(activity)}
						onToggle={() => toggleActivity(activity)}
					/>
				))}
			</ChooseActivity>

			{available.length === 0 && (
				<EmptyState variant="card" message={t("enrollment.stepActivities.noActivities")} />
			)}

			<NavButtons onBack={onBack} onNext={onNext} canProceed={!nothingChosen} />

			<ConflictDialog
				conflict={conflict}
				onConfirm={confirmConflict}
				onCancel={() => setConflict(null)}
			/>
		</FormStep>
	);
}

/** The list of options; once the visitor tries to continue without choosing, it says so. */
function ChooseActivity({
	missing,
	children,
}: Readonly<{ missing: boolean; children: ReactNode }>) {
	const step = useFormStep();
	const show = missing && step?.showErrors;
	return (
		<div
			tabIndex={-1}
			data-required-missing={show || undefined}
			className="flex flex-col gap-3 outline-none"
		>
			{show && (
				<p className="text-body-sm flex items-start gap-1 text-status-danger-text">
					<span className="material-symbols-outlined text-[18px]" aria-hidden="true">
						error
					</span>
					{t("enrollment.stepActivities.chooseOne")}
				</p>
			)}
			{children}
		</div>
	);
}
