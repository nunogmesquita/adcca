import { useEffect, useState } from "react";
import {
	createSuspension,
	deleteSuspension,
	endSuspension,
	type FeeSuspension,
	fetchSuspensionsByAthlete,
	fetchSuspensionsByParent,
} from "@/api/suspensions";
import { DateInput } from "@/components/form/DateInput";
import { Badge, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { todayIso } from "@/utils/dateUtils";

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
	enrollmentOptions?: EnrollmentOption[];
}

/**
 * Reusable suspension management section.
 * Displays active/inactive suspensions with create/end/delete actions.
 * Used in both ParentDetailPage and AthleteDetailPage.
 */
export function SuspensionSection({
	targetType,
	targetId,
	enrollmentOptions,
}: Readonly<SuspensionSectionProps>) {
	const [suspensions, setSuspensions] = useState<FeeSuspension[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreate, setShowCreate] = useState(false);

	function reload() {
		const fetchFn = targetType === "parent" ? fetchSuspensionsByParent : fetchSuspensionsByAthlete;
		fetchFn(targetId)
			.then(setSuspensions)
			.catch(() => setSuspensions([]))
			.finally(() => setLoading(false));
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload depends on targetId/targetType
	useEffect(() => {
		reload();
	}, [targetId, targetType]);

	async function handleCreate(
		startDate: string,
		endDate: string,
		reason: string,
		enrollmentId?: string,
	) {
		const request: Parameters<typeof createSuspension>[0] = {
			startDate,
			endDate: endDate || undefined,
			reason,
		};

		if (enrollmentId) {
			request.enrollmentId = enrollmentId;
		} else if (targetType === "parent") {
			request.parentId = targetId;
		} else {
			request.athleteId = targetId;
		}

		await createSuspension(request);
		setShowCreate(false);
		reload();
	}

	async function handleEnd(id: string) {
		await endSuspension(id);
		reload();
	}

	async function handleDelete(id: string) {
		await deleteSuspension(id);
		reload();
	}

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;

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
				<Button size="sm" variant="outline" onClick={() => setShowCreate(true)}>
					{t("admin.parents.suspensions.suspendBtn")}
				</Button>
			</div>

			{active.map((s) => (
				<SuspensionCard
					key={s.id}
					suspension={s}
					onEnd={() => handleEnd(s.id)}
					onDelete={() => handleDelete(s.id)}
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

			{showCreate && (
				<CreateSuspensionDialog
					targetType={targetType}
					enrollmentOptions={enrollmentOptions}
					onConfirm={handleCreate}
					onCancel={() => setShowCreate(false)}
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
	targetType,
	enrollmentOptions,
	onConfirm,
	onCancel,
}: Readonly<{
	targetType: "parent" | "athlete";
	enrollmentOptions?: EnrollmentOption[];
	onConfirm: (start: string, end: string, reason: string, enrollmentId?: string) => void;
	onCancel: () => void;
}>) {
	const [startDate, setStartDate] = useState(todayIso());
	const [endDate, setEndDate] = useState("");
	const [reason, setReason] = useState("");
	const [selectedEnrollment, setSelectedEnrollment] = useState("");

	const showEnrollmentPicker =
		targetType === "athlete" && enrollmentOptions && enrollmentOptions.length > 0;

	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("admin.parents.suspensions.createTitle")}
			maxWidth="max-w-md"
		>
			<div className="space-y-3">
				{showEnrollmentPicker && (
					<label className="block text-xs font-medium text-text-light">
						<span>{t("admin.parents.suspensions.targetLabel")}</span>
						<select
							value={selectedEnrollment}
							onChange={(e) => setSelectedEnrollment(e.target.value)}
							className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
						>
							<option value="">{t("admin.parents.suspensions.allActivities")}</option>
							{enrollmentOptions.map((opt) => (
								<option key={opt.enrollmentId} value={opt.enrollmentId}>
									{opt.label}
								</option>
							))}
						</select>
					</label>
				)}
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.suspensions.startDate")}</span>
					<DateInput
						value={startDate}
						onChange={(e) => setStartDate(e.target.value)}
						className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.suspensions.endDate")}</span>
					<DateInput
						value={endDate}
						onChange={(e) => setEndDate(e.target.value)}
						className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.suspensions.reason")}</span>
					<input
						type="text"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
					/>
				</label>
			</div>
			<DialogFooter>
				<Button variant="ghost" onClick={onCancel}>
					{t("common.cancel")}
				</Button>
				<Button
					onClick={() => onConfirm(startDate, endDate, reason, selectedEnrollment || undefined)}
					disabled={!reason.trim()}
				>
					{t("admin.parents.suspensions.createBtn")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
