import { useEffect, useState } from "react";
import { addParentCredit, fetchParentBalance, type ParentBalance } from "@/api/credits";
import { Button, Dialog, DialogFooter } from "@/components/ui";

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

	if (loading) return <p className="text-sm text-text-light">A carregar...</p>;
	if (!balance) return <p className="text-sm text-text-light">Erro ao carregar créditos.</p>;

	return (
		<div className="space-y-3">
			<div className="flex items-center justify-between">
				<div>
					<span className="text-sm font-semibold text-gray-800">
						Saldo: {balance.availableBalance.toFixed(2)} EUR
					</span>
				</div>
				<Button size="sm" variant="outline" onClick={() => setShowAdd(true)}>
					Adicionar crédito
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
								<span className="text-gray-700">{c.reason}</span>
								<span className="ml-2 text-text-light">
									({c.createdAt ? new Date(c.createdAt).toLocaleDateString("pt-PT") : "—"})
								</span>
							</div>
							<div className="flex gap-3">
								<span className="text-gray-800 font-medium">{c.amount.toFixed(2)} EUR</span>
								<span className="text-text-light">Restante: {c.remaining.toFixed(2)} EUR</span>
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
		<Dialog open onClose={onCancel} title="Adicionar crédito" maxWidth="max-w-md">
			<div className="space-y-3">
				<label className="block text-xs font-medium text-text-light">
					<span>Valor (EUR) *</span>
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
					<span>Motivo *</span>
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
					Cancelar
				</Button>
				<Button onClick={() => onConfirm(Number(amount), reason)} disabled={!valid}>
					Adicionar
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
