import { useEffect, useState } from "react";
import {
	createSuspension,
	deleteSuspension,
	endSuspension,
	type FeeSuspension,
	fetchSuspensionsByParent,
} from "@/api/suspensions";
import { Badge, Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface ParentSuspensionSectionProps {
	parentId: string;
}

export function ParentSuspensionSection({ parentId }: Readonly<ParentSuspensionSectionProps>) {
	const [suspensions, setSuspensions] = useState<FeeSuspension[]>([]);
	const [loading, setLoading] = useState(true);
	const [showCreate, setShowCreate] = useState(false);

	function reload() {
		fetchSuspensionsByParent(parentId)
			.then(setSuspensions)
			.catch(() => setSuspensions([]))
			.finally(() => setLoading(false));
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload depends on parentId
	useEffect(() => {
		reload();
	}, [parentId]);

	async function handleCreate(startDate: string, endDate: string, reason: string) {
		await createSuspension({
			parentId,
			startDate,
			endDate: endDate || undefined,
			reason,
		});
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
			<div className="flex items-center justify-between">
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
				<CreateSuspensionDialog onConfirm={handleCreate} onCancel={() => setShowCreate(false)} />
			)}
		</div>
	);
}

function SuspensionCard({
	suspension,
	onEnd,
	onDelete,
}: Readonly<{ suspension: FeeSuspension; onEnd?: () => void; onDelete?: () => void }>) {
	return (
		<div className="flex items-center justify-between rounded border border-border p-3">
			<div>
				<div className="flex items-center gap-2">
					<Badge variant={suspension.isActive ? "red" : "gray"}>
						{suspension.isActive
							? t("admin.parents.suspensions.active")
							: t("admin.parents.suspensions.ended")}
					</Badge>
					<span className="text-xs text-text-light">
						{suspension.startDate}
						{suspension.endDate
							? ` — ${suspension.endDate}`
							: ` — ${t("admin.parents.suspensions.noEnd")}`}
					</span>
				</div>
				<p className="mt-1 text-xs text-gray-700">{suspension.reason}</p>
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
	onConfirm,
	onCancel,
}: Readonly<{
	onConfirm: (start: string, end: string, reason: string) => void;
	onCancel: () => void;
}>) {
	const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
	const [endDate, setEndDate] = useState("");
	const [reason, setReason] = useState("");

	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("admin.parents.suspensions.createTitle")}
			maxWidth="max-w-md"
		>
			<div className="space-y-3">
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.suspensions.startDate")}</span>
					<input
						type="date"
						value={startDate}
						onChange={(e) => setStartDate(e.target.value)}
						className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.suspensions.endDate")}</span>
					<input
						type="date"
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
				<Button onClick={() => onConfirm(startDate, endDate, reason)} disabled={!reason.trim()}>
					{t("admin.parents.suspensions.createBtn")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
