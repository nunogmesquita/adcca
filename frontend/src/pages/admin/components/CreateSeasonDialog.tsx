import { useState } from "react";
import { type AdminActivity, createSeason, type Season } from "../../../api/admin";

interface CreateSeasonDialogProps {
	seasons: Season[];
	activities: AdminActivity[];
	onCreated: () => void;
	onClose: () => void;
}

export function CreateSeasonDialog({
	seasons,
	activities,
	onCreated,
	onClose,
}: CreateSeasonDialogProps) {
	const currentYear = new Date().getFullYear();
	const suggestedName = `${currentYear + 1}/${currentYear + 2}`;

	const [name, setName] = useState(suggestedName);
	const [copyFrom, setCopyFrom] = useState<string>("");
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	function toggleActivity(id: string) {
		const next = new Set(selectedIds);
		if (next.has(id)) {
			next.delete(id);
		} else {
			next.add(id);
		}
		setSelectedIds(next);
	}

	function selectAll() {
		setSelectedIds(new Set(activities.map((a) => a.id)));
	}

	function selectNone() {
		setSelectedIds(new Set());
	}

	async function handleSubmit() {
		setLoading(true);
		setError(null);
		try {
			await createSeason({
				name,
				copyFromSeason: copyFrom || undefined,
				activityIdsToCopy: copyFrom ? [...selectedIds] : undefined,
			});
			onCreated();
		} catch (e) {
			setError(e instanceof Error ? e.message : "Erro ao criar época");
		} finally {
			setLoading(false);
		}
	}

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">Criar nova época</h3>

				<div className="mt-4 space-y-4">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="season-name">
							Nome da época
						</label>
						<input
							id="season-name"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="2027/2028"
							className="form-input"
						/>
					</div>

					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="copy-from">
							Copiar atividades de (opcional)
						</label>
						<select
							id="copy-from"
							value={copyFrom}
							onChange={(e) => setCopyFrom(e.target.value)}
							className="form-input"
						>
							<option value="">Não copiar</option>
							{seasons.map((s) => (
								<option key={s.id} value={s.name}>
									{s.name}
								</option>
							))}
						</select>
					</div>

					{copyFrom && activities.length > 0 && (
						<div>
							<div className="mb-2 flex items-center justify-between">
								<span className="text-sm font-medium text-gray-800">Atividades a copiar</span>
								<div className="flex gap-2">
									<button
										type="button"
										onClick={selectAll}
										className="text-xs text-primary hover:underline"
									>
										Todas
									</button>
									<button
										type="button"
										onClick={selectNone}
										className="text-xs text-text-light hover:underline"
									>
										Nenhuma
									</button>
								</div>
							</div>
							<div className="max-h-48 overflow-y-auto rounded border border-border p-2">
								{activities.map((a) => (
									<label key={a.id} className="flex items-center gap-2 py-1 cursor-pointer">
										<input
											type="checkbox"
											checked={selectedIds.has(a.id)}
											onChange={() => toggleActivity(a.id)}
											className="h-3.5 w-3.5 accent-primary"
										/>
										<span className="text-xs">
											<strong>{a.code}</strong> — {a.sport} {a.level}
										</span>
									</label>
								))}
							</div>
						</div>
					)}
				</div>

				{error && (
					<div className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
						{error}
					</div>
				)}

				<div className="mt-5 flex justify-end gap-3">
					<button
						type="button"
						onClick={onClose}
						disabled={loading}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
					<button
						type="button"
						onClick={handleSubmit}
						disabled={loading || !name}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50"
					>
						{loading ? "A criar..." : "Criar época"}
					</button>
				</div>
			</div>
		</div>
	);
}
