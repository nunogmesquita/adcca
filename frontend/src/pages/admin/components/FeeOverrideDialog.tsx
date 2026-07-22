import { useState } from "react";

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
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
			<div className="w-full max-w-md rounded-xl border border-border bg-white p-6 shadow-lg">
				<h3 className="text-lg font-semibold text-gray-800 mb-4">{title}</h3>

				<div className="space-y-4">
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-700"
							htmlFor="override-amount"
						>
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

				<div className="mt-6 flex items-center justify-between">
					<div>
						{onClear && (
							<button
								type="button"
								onClick={onClear}
								className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
							>
								Remover override
							</button>
						)}
					</div>
					<div className="flex gap-2">
						<button
							type="button"
							onClick={onCancel}
							className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
						>
							Cancelar
						</button>
						<button
							type="button"
							onClick={handleConfirm}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
						>
							Confirmar
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
