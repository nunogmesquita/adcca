import { useState } from "react";
import { Button, Dialog, DialogFooter } from "@/components/ui";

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
			setError("Introduza um valor válido (≥ 0)");
			return;
		}
		onConfirm(parsed, note);
	}

	return (
		<Dialog open onClose={onCancel} title={title} maxWidth="max-w-md">
			<div className="space-y-4">
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="override-amount">
						Valor mensal (EUR)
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
						className="w-full rounded border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
						placeholder="Ex: 35.00"
					/>
					{error && <p className="mt-1 text-xs text-red-600">{error}</p>}
				</div>
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="override-note">
						Nota (opcional)
					</label>
					<textarea
						id="override-note"
						value={note}
						onChange={(e) => setNote(e.target.value)}
						className="w-full rounded border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none resize-none"
						rows={3}
						placeholder="Motivo da alteração..."
						maxLength={500}
					/>
				</div>
			</div>
			<DialogFooter>
				<div className="flex w-full items-center justify-between">
					<div>
						{onClear && (
							<Button variant="danger" size="sm" onClick={onClear}>
								Remover override
							</Button>
						)}
					</div>
					<div className="flex gap-2">
						<Button variant="outline" onClick={onCancel}>
							Cancelar
						</Button>
						<Button variant="primary" onClick={handleConfirm}>
							Confirmar
						</Button>
					</div>
				</div>
			</DialogFooter>
		</Dialog>
	);
}
