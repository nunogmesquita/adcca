import { useEffect, useState } from "react";
import { addParentCredit, fetchParentBalance, type ParentBalance } from "@/api/credits";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface ParentCreditSectionProps {
	parentId: string;
}

export function ParentCreditSection({ parentId }: Readonly<ParentCreditSectionProps>) {
	const [balance, setBalance] = useState<ParentBalance | null>(null);
	const [loading, setLoading] = useState(true);
	const [showAdd, setShowAdd] = useState(false);

	function reload() {
		fetchParentBalance(parentId)
			.then(setBalance)
			.catch(() => setBalance(null))
			.finally(() => setLoading(false));
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload depends on parentId
	useEffect(() => {
		reload();
	}, [parentId]);

	async function handleAdd(amount: number, reason: string) {
		await addParentCredit(parentId, amount, reason);
		setShowAdd(false);
		reload();
	}

	if (loading) return <p className="text-sm text-text-light">{t("common.loading")}</p>;
	if (!balance)
		return <p className="text-sm text-text-light">{t("admin.parents.credits.errorLoading")}</p>;

	return (
		<div className="space-y-3">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<span className="text-sm font-semibold text-on-surface">
						{t("admin.parents.credits.balance", { amount: money(balance.availableBalance) })}
					</span>
				</div>
				<Button size="sm" variant="outline" onClick={() => setShowAdd(true)}>
					{t("admin.parents.credits.addCredit")}
				</Button>
			</div>

			{balance.credits.length > 0 && (
				<div className="space-y-1">
					{balance.credits.map((c) => (
						<div
							key={c.id}
							className="flex items-center justify-between text-xs rounded border border-border p-2"
						>
							<div>
								<span className="text-on-surface-variant">{c.reason}</span>
								<span className="ml-2 text-text-light">
									({c.createdAt ? new Date(c.createdAt).toLocaleDateString("pt-PT") : "—"})
								</span>
							</div>
							<div className="flex gap-3">
								<span className="text-on-surface font-medium">{money(c.amount)}</span>
								<span className="text-text-light">
									{t("admin.parents.credits.remaining", { amount: money(c.remaining) })}
								</span>
							</div>
						</div>
					))}
				</div>
			)}

			{showAdd && <AddCreditDialog onConfirm={handleAdd} onCancel={() => setShowAdd(false)} />}
		</div>
	);
}

function AddCreditDialog({
	onConfirm,
	onCancel,
}: Readonly<{ onConfirm: (amount: number, reason: string) => void; onCancel: () => void }>) {
	const [amount, setAmount] = useState("");
	const [reason, setReason] = useState("");
	const valid = Number(amount) > 0 && reason.trim().length > 0;

	return (
		<Dialog
			open
			onClose={onCancel}
			title={t("admin.parents.credits.addCreditTitle")}
			maxWidth="max-w-md"
		>
			<div className="space-y-3">
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.credits.amountLabel")}</span>
					<input
						type="number"
						step="0.01"
						min="0.01"
						value={amount}
						onChange={(e) => setAmount(e.target.value)}
						className="mt-1 w-full rounded border border-border px-3 py-1.5 text-sm"
					/>
				</label>
				<label className="block text-xs font-medium text-text-light">
					<span>{t("admin.parents.credits.reasonLabel")}</span>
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
				<Button onClick={() => onConfirm(Number(amount), reason)} disabled={!valid}>
					{t("admin.parents.credits.addBtn")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
