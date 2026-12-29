import { useState } from "react";
import {
	createSuspension,
	deleteSuspension,
	endSuspension,
	type FeeSuspension,
	fetchSuspensionsByAthlete,
	fetchSuspensionsByParent,
} from "@/api/suspensions";
import { Field, SelectField } from "@/components/form";
import { Alert, Badge, Button, FormDialog, LoadError, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";

export interface EnrollmentOption {
	enrollmentId: string;
	label: string;
}

interface SuspensionSectionProps {
	/** Target type for suspension */
	targetType: "parent" | "athlete";
	/** ID of the parent or athlete */
	targetId: string;
	/** Available enrollments to suspend individually (only for athlete target) */
	enrollmentOptions?: readonly EnrollmentOption[];
}

/**
 * Reusable suspension management section.
 * Displays active/inactive suspensions with create/end/delete actions.
 * Used in both ParentDetailPage and AthleteDetailPage.
 */
export function SuspensionSection({
	targetType,
	targetId,
	enrollmentOptions = [],
}: Readonly<SuspensionSectionProps>) {
	const {
		data: suspensions,
		status,
		error: loadError,
		reload,
	} = useAsync(
		() =>
			targetType === "parent"
				? fetchSuspensionsByParent(targetId)
				: fetchSuspensionsByAthlete(targetId),
		[targetId, targetType],
	);
	const [creating, setCreating] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function change(work: () => Promise<unknown>) {
		setError(null);
		try {
			await work();
			reload();
		} catch (err) {
			setError(errorMessage(err, t("common.requestError")));
		}
	}

	if (status === "loading") return <LoadingState />;
	if (!suspensions) {
		return <LoadError message={errorMessage(loadError, t("common.loadError"))} onRetry={reload} />;
	}

	const active = suspensions.filter((s) => s.isActive);
	const inactive = suspensions.filter((s) => !s.isActive);

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<span className="text-xs text-text-light">
					{active.length > 0
						? t("admin.parents.suspensions.activeSuspensions", { count: String(active.length) })
						: t("admin.parents.suspensions.noActiveSuspensions")}
				</span>
				<Button size="sm" variant="outline" onClick={() => setCreating(true)}>
					{t("admin.parents.suspensions.suspendBtn")}
				</Button>
			</div>

			{error && <Alert>{error}</Alert>}
			{active.map((s) => (
				<SuspensionCard
					key={s.id}
					suspension={s}
					onEnd={() => change(() => endSuspension(s.id))}
					onDelete={() => change(() => deleteSuspension(s.id))}
				/>
			))}

			{inactive.length > 0 && (
				<details className="text-xs">
					<summary className="cursor-pointer text-text-light hover:text-text">
						{t("admin.parents.suspensions.historyLabel", { count: String(inactive.length) })}
					</summary>
					<div className="mt-2 space-y-2">
						{inactive.map((s) => (
							<SuspensionCard key={s.id} suspension={s} />
						))}
					</div>
				</details>
			)}

			{creating && (
				<CreateSuspensionDialog
					enrollmentOptions={targetType === "athlete" ? enrollmentOptions : []}
					onCreate={async ({ enrollmentId, ...suspension }) => {
						const whole =
							targetType === "parent" ? { parentId: targetId } : { athleteId: targetId };
						await createSuspension({
							...suspension,
							...(enrollmentId ? { enrollmentId } : whole),
						});
						setCreating(false);
						reload();
					}}
					onClose={() => setCreating(false)}
				/>
			)}
		</div>
	);
}

function SuspensionCard({
	suspension,
	onEnd,
	onDelete,
}: Readonly<{ suspension: FeeSuspension; onEnd?: () => void; onDelete?: () => void }>) {
	let targetLabel = "";
	if (suspension.enrollmentLabel) {
		targetLabel = ` · ${suspension.enrollmentLabel}`;
	} else if (suspension.athleteName) {
		targetLabel = ` · ${suspension.athleteName}`;
	}

	return (
		<div className="flex items-center justify-between rounded border border-border p-3">
			<div>
				<div className="flex items-center gap-2">
					<Badge variant={suspension.isActive ? "red" : "gray"}>
						{suspension.isActive
							? t("admin.parents.suspensions.active")
							: t("admin.parents.suspensions.ended")}
					</Badge>
					{targetLabel && (
						<span className="text-xs font-medium text-on-surface-variant">{targetLabel}</span>
					)}
					<span className="text-xs text-text-light">
						{suspension.startDate}
						{suspension.endDate
							? ` — ${suspension.endDate}`
							: ` — ${t("admin.parents.suspensions.noEnd")}`}
					</span>
				</div>
				<p className="mt-1 text-xs text-on-surface-variant">{suspension.reason}</p>
			</div>
			{suspension.isActive && (
				<div className="flex gap-1">
					{onEnd && (
						<Button variant="ghost" size="sm" onClick={onEnd}>
							{t("admin.parents.suspensions.endBtn")}
						</Button>
					)}
					{onDelete && (
						<Button variant="danger" size="sm" onClick={onDelete}>
							{t("common.delete")}
						</Button>
					)}
				</div>
			)}
		</div>
	);
}

function CreateSuspensionDialog({
	enrollmentOptions,
	onCreate,
	onClose,
}: Readonly<{
	/** The athlete's activities, to suspend only one; empty suspends them all. */
	enrollmentOptions: readonly EnrollmentOption[];
	onCreate: (suspension: {
		startDate: string;
		endDate?: string;
		reason: string;
		enrollmentId?: string;
	}) => Promise<void>;
	onClose: () => void;
}>) {
	const [startDate, setStartDate] = useState(todayIso());
	const [endDate, setEndDate] = useState("");
	const [reason, setReason] = useState("");
	const [enrollmentId, setEnrollmentId] = useState("");

	return (
		<FormDialog
			title={t("admin.parents.suspensions.createTitle")}
			maxWidth="max-w-md"
			submitLabel={t("admin.parents.suspensions.createBtn")}
			submitDisabled={!reason.trim()}
			onSubmit={() =>
				onCreate({
					startDate,
					endDate: endDate || undefined,
					reason,
					enrollmentId: enrollmentId || undefined,
				})
			}
			onClose={onClose}
		>
			{enrollmentOptions.length > 0 && (
				<SelectField
					label={t("admin.parents.suspensions.targetLabel")}
					value={enrollmentId}
					options={enrollmentOptions.map((o) => ({ value: o.enrollmentId, label: o.label }))}
					onChange={setEnrollmentId}
					nullable
					nullLabel={t("admin.parents.suspensions.allActivities")}
				/>
			)}
			<Field
				label={t("admin.parents.suspensions.startDate")}
				type="date"
				value={startDate}
				onChange={setStartDate}
				required
			/>
			<Field
				label={t("admin.parents.suspensions.endDate")}
				type="date"
				value={endDate}
				onChange={setEndDate}
			/>
			<Field
				label={t("admin.parents.suspensions.reason")}
				value={reason}
				onChange={setReason}
				required
			/>
		</FormDialog>
	);
}
