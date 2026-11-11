import { useState } from "react";
import { Button, Dialog, DialogFooter } from "@/components/ui";
import { t } from "@/i18n";

interface FeeOverrideDialogProps {
	title: string;
	currentAmount?: number | null;
	currentNote?: string | null;
	onConfirm: (amount: number, note: string) => void;
	onClear?: () => void;
	onCancel: () => void;
}

export function FeeOverrideDialog({
	title,
	currentAmount,
	currentNote,
	onConfirm,
	onClear,
	onCancel,
}: Readonly<FeeOverrideDialogProps>) {
	const [amount, setAmount] = useState(currentAmount != null ? String(currentAmount) : "");
	const [note, setNote] = useState(currentNote ?? "");
	const [error, setError] = useState<string | null>(null);

	function handleConfirm() {
		const parsed = Number.parseFloat(amount);
		if (Number.isNaN(parsed) || parsed < 0) {
			setError(t("admin.shared.feeOverride.amountError"));
			return;
		}
		onConfirm(parsed, note);
	}

	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			<div className="space-y-4">
				<div>
					<label
						className="mb-1 block text-sm font-medium text-on-surface-variant"
						htmlFor="override-amount"
					>
						{t("admin.shared.feeOverride.amountLabel")}
					</label>
					<input
						id="override-amount"
						type="number"
						min="0"
						step="0.01"
						value={amount}
						onChange={(e) => {
							setAmount(e.target.value);
							setError(null);
						}}
						className="w-full rounded border border-border bg-surface px-3 py-2 text-sm focus:border-on-surface focus:outline-none"
						placeholder={t("admin.shared.feeOverride.amountPlaceholder")}
					/>
					{error && (
						<p role="alert" className="mt-1 text-xs text-status-danger-text">
							{error}
						</p>
					)}
				</div>
				<div>
					<label
						className="mb-1 block text-sm font-medium text-on-surface-variant"
						htmlFor="override-note"
					>
						{t("admin.shared.feeOverride.noteLabel")}
					</label>
					<textarea
						id="override-note"
						value={note}
						onChange={(e) => setNote(e.target.value)}
						className="w-full rounded border border-border bg-surface px-3 py-2 text-sm focus:border-on-surface focus:outline-none resize-none"
						rows={3}
						placeholder={t("admin.shared.feeOverride.notePlaceholder")}
						maxLength={500}
					/>
				</div>
			</div>
			<DialogFooter>
				<div className="flex w-full items-center justify-between">
					<div>
						{onClear && (
							<Button variant="danger" size="sm" onClick={onClear}>
								{t("admin.shared.feeOverride.removeOverride")}
							</Button>
						)}
					</div>
					<div className="flex gap-2">
						<Button variant="outline" onClick={onCancel}>
							{t("common.cancel")}
						</Button>
						<Button variant="primary" onClick={handleConfirm}>
							{t("common.confirm")}
						</Button>
					</div>
				</div>
			</DialogFooter>
		</Dialog>
	);
}
