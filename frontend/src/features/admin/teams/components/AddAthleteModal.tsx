import { useState } from "react";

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

	const toggleAthlete = (id: string) => {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	};

	const handleConfirm = () => {
		if (selected.size > 0) {
			onConfirm(Array.from(selected));
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">Adicionar atletas</h3>
				<p className="mt-1 text-xs text-text-light">Selecione os atletas para adicionar à equipa</p>

				{/* Search */}
				<input
					type="text"
					placeholder="Pesquisar atleta..."
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm focus:border-primary focus:outline-none"
				/>

				{/* List */}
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

				{/* Actions */}
				<div className="mt-5 flex items-center justify-between">
					<span className="text-xs text-text-light">
						{selected.size} selecionado{selected.size !== 1 ? "s" : ""}
					</span>
					<div className="flex gap-3">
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
							disabled={selected.size === 0}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
						>
							Adicionar
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
