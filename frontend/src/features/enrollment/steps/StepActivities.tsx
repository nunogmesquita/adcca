import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { ActivityGroupResponse, ActivitySelection } from "@/api/client";
import { FieldGroup, FormField, FormStep, NavButtons, useFormStep } from "@/components/form";
import { DateInput } from "@/components/form/DateInput";
import { MultiActivityDiscountNote } from "@/components/MultiActivityDiscountNote";
import { Button, Dialog, DialogFooter, EmptyState, Icon } from "@/components/ui";
import { SCHOOL_YEARS, weekdayLabel } from "@/data/constants";
import { t } from "@/i18n";
import { isEligible } from "@/utils/activityEligibility";
import { parseLocalDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { shortName } from "@/utils/shortName";
import { isPastDate, timesOverlap, yesterdayIso } from "@/utils/validation";
import { includesActivity, toggleActivity } from "../activitySelection";
import type { AthleteAnswers } from "../enrollmentAnswers";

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

type AgeAnswers = Pick<AthleteAnswers, "birthDate" | "schoolYear">;

interface StepActivitiesProps {
	activities: ActivityGroupResponse[];
	loading: boolean;
	/** Who the activities are for: the birth year and school year decide which are open to them. */
	athlete: AgeAnswers & Pick<AthleteAnswers, "name" | "gender">;
	/**
	 * Set when the step opens the enrolment: it first asks the birth date and school year. Left out
	 * where the athlete is already known.
	 */
	onAgeChange?: (change: Partial<AgeAnswers>) => void;
	selections: ActivitySelection[];
	setSelections: (v: ActivitySelection[]) => void;
	/** An activity chosen before the form (Horários, home finder), selected once it's open. */
	preselect?: ActivitySelection | null;
	onBack: () => void;
	onNext: () => void;
	/** What the athlete already does this season, which can be marked for removal. */
	enrolledActivities?: EnrolledActivityInfo[];
	removals?: ActivitySelection[];
	setRemovals?: (v: ActivitySelection[]) => void;
}

/** 1.º–2.º ciclo: the children the Hoopi project is for. */
const HOOPI_SCHOOL_YEARS = ["ANO_1", "ANO_2", "ANO_3", "ANO_4", "ANO_5", "ANO_6"];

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

/**
 * Two activities of the same sport and level can share a timetable; listing it twice says nothing
 * new and gives React two rows with one key.
 */
function uniqueOptions(options: ActivityGroupResponse["scheduleOptions"]) {
	const seen = new Set<string>();
	return options.flatMap((option) => {
		const key = `${option.team ?? ""}${option.slots.map((s) => `${s.weekday}${s.startTime}${s.endTime}`).join(",")}`;
		if (seen.has(key)) return [];
		seen.add(key);
		return [{ option, key }];
	});
}

// --- Sub-components ---

function ActivityScheduleDetails({ activity }: Readonly<{ activity: ActivityGroupResponse }>) {
	return (
		<>
			<div className="mt-2 space-y-1">
				{uniqueOptions(activity.scheduleOptions).map(({ option, key: optionKey }) => {
					return (
						<div
							key={`${activity.sport}-${activity.level}-${optionKey}`}
							className="text-xs text-text-muted"
						>
							{option.team && (
								<span className="font-medium text-on-surface-variant">{option.team}: </span>
							)}
							{option.slots
								.map((s) => `${weekdayLabel(s.weekday)} ${s.startTime}-${s.endTime}`)
								.join(" | ")}
						</div>
					);
				})}
				{activity.scheduleOptions.some((o) => o.team) && (
					<p className="text-xs text-text-muted">
						{t("enrollment.stepActivities.teamChosenByClub")}
					</p>
				)}
			</div>
			<div className="mt-1 text-xs text-text-muted">
				{activity.location} · {t("common.pricePerMonth", { price: money(activity.price) })}
			</div>
			{activity.note?.trim() && (
				<p className="mt-2 whitespace-pre-line text-xs text-on-surface-variant">
					{activity.note.trim()}
				</p>
			)}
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

	// A full group with a waiting list can still be chosen; one without cannot take anyone.
	const closed = activity.full === true && activity.waitlistEnabled !== true;

	return (
		<button
			type="button"
			onClick={onToggle}
			aria-pressed={selected}
			disabled={closed && !selected}
			className={`w-full cursor-pointer border-2 p-4 text-start transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 ${selected ? "border-primary bg-primary/5" : "border-outline bg-surface hover:border-primary/50"}`}
		>
			<div className="flex items-center justify-between gap-4">
				<div>
					<div className="flex flex-wrap items-center gap-2">
						<span className="text-headline-sm text-on-surface">{label}</span>
						{activity.full === true && (
							<span className="bg-status-warning-bg px-2 py-0.5 text-[11px] font-semibold text-status-warning-text">
								{closed
									? t("enrollment.addActivity.fullNoWaitlist")
									: t("enrollment.addActivity.fullBadge")}
							</span>
						)}
					</div>
					<div className="mt-0.5 text-xs font-medium text-secondary-ink">{activity.level}</div>
					<ActivityScheduleDetails activity={activity} />
				</div>
				<span
					aria-hidden="true"
					className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 ${selected ? "border-primary bg-primary text-white" : "border-outline"}`}
				>
					{selected && <Icon name="check" />}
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
		? "border-status-danger-text bg-status-danger-bg"
		: "border-outline bg-surface hover:border-status-danger-text/50";

	return (
		<button
			type="button"
			onClick={onToggle}
			className={`cursor-pointer w-full border-2 p-4 text-start transition ${containerClass}`}
		>
			<div className="flex items-center justify-between">
				<div>
					<div className="flex items-center gap-2">
						<span
							className={`text-headline-sm text-on-surface ${markedForRemoval ? "line-through" : ""}`}
						>
							{label}
						</span>
						{status === "WAITLISTED" && (
							<span className="bg-status-warning-bg px-2 py-0.5 text-[11px] font-semibold text-status-warning-text">
								{t("enrollment.addActivity.waitlistBadge")}
								{waitlistRank != null
									? ` · ${t("enrollment.addActivity.waitlistRank", { rank: String(waitlistRank) })}`
									: ""}
							</span>
						)}
					</div>
					<div className="mt-0.5 text-xs font-medium text-secondary-ink">{activity.level}</div>
					<ActivityScheduleDetails activity={activity} />
					{markedForRemoval && (
						<div className="mt-1 text-xs font-semibold text-status-danger-text">
							{t("enrollment.addActivity.markedForRemoval")}
						</div>
					)}
				</div>
				<div
					className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 ${markedForRemoval ? "border-status-danger-text bg-status-danger-text text-white" : "border-outline"}`}
				>
					<Icon name={markedForRemoval ? "close" : "check"} size={18} />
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
					<p className="text-body-md text-on-surface-variant">
						{t("enrollment.stepActivities.conflictMessage", {
							incoming: conflict.incoming.level
								? `${conflict.incoming.sport} (${conflict.incoming.level})`
								: conflict.incoming.sport,
							existing: conflict.existing.level
								? `${conflict.existing.sport} (${conflict.existing.level})`
								: conflict.existing.sport,
							schedule: `${weekdayLabel(conflict.weekday)} ${conflict.startTime}-${conflict.endTime}`,
						})}
					</p>
					<p className="mt-2 text-sm text-text-muted">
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
	athlete,
	onAgeChange,
	selections,
	setSelections,
	preselect = null,
	onBack,
	onNext,
	enrolledActivities,
	removals = [],
	setRemovals,
}: Readonly<StepActivitiesProps>) {
	const { birthDate, schoolYear } = athlete;
	const name = shortName(athlete.name);
	const [conflict, setConflict] = useState<ConflictInfo | null>(null);
	const preselectApplied = useRef(false);

	const available = useMemo(() => {
		const birthYear = birthDate ? parseLocalDate(birthDate).getFullYear() : null;
		return activities.filter((a) => isEligible(a, { birthYear, schoolYear }));
	}, [activities, birthDate, schoolYear]);

	// A changed birth date or school year can close activities already chosen; drop those.
	const stale = selections.filter((s) => !includesActivity(available, s));
	// biome-ignore lint/correctness/useExhaustiveDependencies: prune only when the open activities change
	useEffect(() => {
		if (!loading && onAgeChange && stale.length > 0) {
			setSelections(selections.filter((s) => !stale.includes(s)));
		}
	}, [available, loading]);

	const preselectOpen = preselect !== null && includesActivity(available, preselect);
	// biome-ignore lint/correctness/useExhaustiveDependencies: apply the pre-chosen activity once
	useEffect(() => {
		if (loading || !preselect || !preselectOpen || preselectApplied.current) return;
		preselectApplied.current = true;
		if (!includesActivity(selections, preselect)) setSelections([...selections, preselect]);
	}, [loading, preselectOpen]);

	function toggle(activity: ActivityGroupResponse) {
		const chosen = available.filter((a) => includesActivity(selections, a));
		const detected = includesActivity(selections, activity) ? null : findConflict(activity, chosen);
		if (detected) setConflict(detected);
		else setSelections(toggleActivity(selections, activity));
	}

	function confirmConflict() {
		if (!conflict) return;
		setSelections(toggleActivity(selections, conflict.incoming));
		setConflict(null);
	}

	if (loading)
		return <div className="py-10 text-center text-text-muted">{t("common.loading")}</div>;

	const nothingChosen = selections.length === 0 && removals.length === 0;
	const ageKnown = !onAgeChange || Boolean(birthDate && isPastDate(birthDate) && schoolYear);
	const canProceed = ageKnown && !nothingChosen;

	return (
		<FormStep
			title={t("enrollment.stepActivities.title")}
			subtitle={
				name
					? t("enrollment.stepActivities.subtitle", {
							article: athlete.gender === "M" ? "o" : "a",
							name,
							count: available.length,
						})
					: t("enrollment.stepActivities.subtitleNew")
			}
		>
			<MultiActivityDiscountNote />

			{onAgeChange && (
				<AgeQuestion birthDate={birthDate} schoolYear={schoolYear} onChange={onAgeChange} />
			)}

			{onAgeChange && ageKnown && HOOPI_SCHOOL_YEARS.includes(schoolYear) && <HoopiNote />}

			{preselect && ageKnown && !loading && !preselectOpen && (
				<p className="text-body-sm border-l-4 border-secondary bg-secondary/10 p-3 text-on-surface">
					{t("enrollment.stepActivities.preselectUnavailable", { sport: preselect.sport })}
				</p>
			)}

			{ageKnown && (
				<>
					{enrolledActivities && enrolledActivities.length > 0 && (
						<div className="space-y-2">
							<h3 className="text-label text-on-surface-variant">
								{t("enrollment.addActivity.enrolledTitle")}
							</h3>
							<p className="text-xs text-text-muted">{t("enrollment.addActivity.enrolledHint")}</p>
							<div className="space-y-3">
								{enrolledActivities.map((info) => (
									<EnrolledActivityCard
										key={`enrolled-${info.activity.sport}-${info.activity.level}`}
										info={info}
										markedForRemoval={includesActivity(removals, info.activity)}
										onToggle={() => setRemovals?.(toggleActivity(removals, info.activity))}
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
								selected={includesActivity(selections, activity)}
								onToggle={() => toggle(activity)}
							/>
						))}
					</ChooseActivity>

					{available.length === 0 && (
						<EmptyState variant="card" message={t("enrollment.stepActivities.noActivities")} />
					)}
				</>
			)}

			<NavButtons onBack={onBack} onNext={onNext} canProceed={canProceed} />

			<ConflictDialog
				conflict={conflict}
				onConfirm={confirmConflict}
				onCancel={() => setConflict(null)}
			/>
		</FormStep>
	);
}

/** Birth date and school year: what decides which activities the child can join. */
function AgeQuestion({
	birthDate,
	schoolYear,
	onChange,
}: Readonly<AgeAnswers & { onChange: (change: Partial<AgeAnswers>) => void }>) {
	return (
		<FieldGroup legend={t("enrollment.stepActivities.ageLegend")} className="sm:grid-cols-2">
			<FormField
				label={t("enrollment.stepAthlete.birthDate")}
				missing={!birthDate}
				error={
					birthDate && !isPastDate(birthDate) ? t("enrollment.validation.birthDateInPast") : null
				}
			>
				{(control) => (
					<DateInput
						{...control}
						value={birthDate}
						max={yesterdayIso()}
						onChange={(e) => onChange({ birthDate: e.target.value })}
						className="form-input"
					/>
				)}
			</FormField>
			<FormField
				label={t("enrollment.stepAthlete.schoolYear")}
				hint={t("enrollment.stepAthlete.schoolYearHint")}
				missing={!schoolYear}
			>
				{(control) => (
					<select
						{...control}
						value={schoolYear}
						onChange={(e) => onChange({ schoolYear: e.target.value })}
						className="form-input"
					>
						<option value="">{t("enrollment.stepAthlete.schoolYearPlaceholder")}</option>
						{SCHOOL_YEARS.map((sy) => (
							<option key={sy.key} value={sy.key}>
								{sy.label}
							</option>
						))}
					</select>
				)}
			</FormField>
		</FieldGroup>
	);
}

/** What the Hoopi project is, for families whose child can join it. */
function HoopiNote() {
	return (
		<details className="group border-l-4 border-secondary bg-secondary/10 p-4">
			<summary className="text-label flex min-h-11 cursor-pointer list-none items-center justify-between text-on-surface marker:hidden">
				{t("enrollment.hoopi.title")}
				<Icon
					name="expand_more"
					size={24}
					className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
				/>
			</summary>
			<p className="text-body-sm mt-2 whitespace-pre-line text-on-surface-variant">
				{t("enrollment.hoopi.info")}
			</p>
		</details>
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
					<Icon name="error" size={18} />
					{t("enrollment.stepActivities.chooseOne")}
				</p>
			)}
			{children}
		</div>
	);
}
