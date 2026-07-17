import { useState } from "react";
import { fetchAthleteById } from "../../../../api/admin";
import type { TeamAthlete } from "../../../../api/teams";
import { downloadModelo2, downloadModelo2Zip, printModelo2 } from "../../../../utils/fillModelo2";

interface Modelo2DialogProps {
	athletes: TeamAthlete[];
	teamName: string;
	season?: string;
	level?: string;
	onClose: () => void;
}

export function Modelo2Dialog({ athletes, teamName, season, level, onClose }: Modelo2DialogProps) {
	const [selected, setSelected] = useState<Set<string>>(new Set(athletes.map((a) => a.id)));
	const [loading, setLoading] = useState(false);

	const toggle = (id: string) =>
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});

	const toggleAll = () =>
		setSelected(
			selected.size === athletes.length ? new Set() : new Set(athletes.map((a) => a.id)),
		);

	const buildEntries = async () => {
		const chosen = athletes.filter((a) => selected.has(a.id));
		return Promise.all(
			chosen.map(async (ta) => {
				const full = await fetchAthleteById(ta.id);
				return {
					filename: `modelo2_${full.name.replace(/\s+/g, "_")}.pdf`,
					data: {
						athleteName: full.name,
						birthDate: full.birthDate,
						gender: full.gender,
						nif: full.nif,
						cc: full.cc,
						niss: full.niss,
						healthNumber: full.healthNumber,
						address: full.address,
						zipCode: full.zipCode,
						city: full.city,
						phone: full.phone,
						parentName: full.parent.name,
						parentPhone: full.parent.phone,
						parentEmail: full.parent.email,
						parentRelation: full.parent.relation,
						jerseyNumber: ta.jerseyNumber,
						season,
						level,
					},
				};
			}),
		);
	};

	const handleDownload = async () => {
		if (selected.size === 0) return;
		setLoading(true);
		try {
			const entries = await buildEntries();
			if (entries.length === 1 && entries[0]) {
				await downloadModelo2(entries[0].data, entries[0].filename);
			} else {
				await downloadModelo2Zip(entries, `modelo2_${teamName.replace(/\s+/g, "_")}.zip`);
			}
			onClose();
		} finally {
			setLoading(false);
		}
	};

	const handlePrint = async () => {
		if (selected.size === 0) return;
		setLoading(true);
		try {
			const entries = await buildEntries();
			for (const entry of entries) {
				await printModelo2(entry.data);
			}
			onClose();
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">Modelo 2 — {teamName}</h3>
				<p className="mt-1 text-sm text-text-light">Selecione os atletas para gerar o Modelo 2.</p>

				<div className="mt-4 space-y-1 max-h-64 overflow-y-auto">
					<label className="flex items-center gap-2 rounded px-2 py-1.5 text-xs font-semibold text-text-light hover:bg-bg-light cursor-pointer">
						<input
							type="checkbox"
							checked={selected.size === athletes.length}
							onChange={toggleAll}
							className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
						/>
						Selecionar todos
					</label>
					<div className="border-t border-border pt-1">
						{athletes.map((a) => (
							<label
								key={a.id}
								className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-gray-800 hover:bg-bg-light cursor-pointer"
							>
								<input
									type="checkbox"
									checked={selected.has(a.id)}
									onChange={() => toggle(a.id)}
									className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
								/>
								<span className="flex-1 truncate">{a.name}</span>
								{a.jerseyNumber != null && (
									<span className="text-xs text-text-light">#{a.jerseyNumber}</span>
								)}
							</label>
						))}
					</div>
				</div>

				<div className="mt-5 flex items-center justify-between gap-3">
					<button
						type="button"
						onClick={onClose}
						disabled={loading}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light disabled:opacity-50 cursor-pointer"
					>
						Cancelar
					</button>
					<div className="flex gap-2">
						<button
							type="button"
							onClick={handlePrint}
							disabled={loading || selected.size === 0}
							className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-text hover:bg-bg-light disabled:opacity-50 cursor-pointer"
						>
							{loading ? "A processar..." : "Imprimir"}
						</button>
						<button
							type="button"
							onClick={handleDownload}
							disabled={loading || selected.size === 0}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
						>
							{loading
								? "A processar..."
								: selected.size > 1
									? "Descarregar ZIP"
									: "Descarregar PDF"}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
