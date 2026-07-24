import { useState } from "react";
import { Button, Dialog, DialogFooter } from "@/components/ui";

interface AvailableAthlete {
	id: string;
	name: string;
	birthDate: string;
	gender: string;
}

interface AddAthleteModalProps {
	availableAthletes: AvailableAthlete[];
	onConfirm: (athleteIds: string[]) => void;
	onCancel: () => void;
}

export function AddAthleteModal({
	availableAthletes,
	onConfirm,
	onCancel,
}: Readonly<AddAthleteModalProps>) {
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [search, setSearch] = useState("");

	const filtered = availableAthletes.filter((a) =>
		a.name.toLowerCase().includes(search.toLowerCase()),
	);

	function toggleAthlete(id: string) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	return (
		<Dialog
			open
			onClose={onCancel}
			title="Adicionar atletas"
			description="Selecione os atletas para adicionar à equipa"
			maxWidth="max-w-md"
		>
			<input
				type="text"
				placeholder="Pesquisar atleta..."
				value={search}
				onChange={(e) => setSearch(e.target.value)}
				className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
			/>
			<div className="mt-3 max-h-64 overflow-y-auto space-y-1">
				{filtered.length === 0 && (
					<p className="py-4 text-center text-xs text-text-light italic">
						Nenhum atleta disponível
					</p>
				)}
				{filtered.map((athlete) => (
					<label
						key={athlete.id}
						className={`flex items-center gap-3 rounded-lg border px-3 py-2 cursor-pointer transition ${
							selected.has(athlete.id)
								? "border-primary bg-primary/5"
								: "border-border hover:border-primary/30"
						}`}
					>
						<input
							type="checkbox"
							checked={selected.has(athlete.id)}
							onChange={() => toggleAthlete(athlete.id)}
							className="h-4 w-4 rounded border-gray-300 text-primary accent-primary"
						/>
						<span className="flex-1 text-sm font-medium text-gray-800">{athlete.name}</span>
						<span className="text-xs text-text-light">{athlete.gender}</span>
					</label>
				))}
			</div>
			<DialogFooter>
				<span className="text-xs text-text-light mr-auto">
					{selected.size} selecionado{selected.size !== 1 ? "s" : ""}
				</span>
				<Button variant="outline" onClick={onCancel}>
					Cancelar
				</Button>
				<Button onClick={() => onConfirm(Array.from(selected))} disabled={selected.size === 0}>
					Adicionar
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
