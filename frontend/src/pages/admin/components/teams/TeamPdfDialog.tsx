import { useState } from "react";
import type { TeamAthlete } from "../../../../api/teams";

export interface TeamPdfEntry<TData = Record<string, unknown>> {
	filename: string;
	data: TData;
}

interface TeamPdfDialogProps<TData> {
	/** All athletes to show in the list (pre-filtered for eligibility by the caller) */
	athletes: TeamAthlete[];
	title: string;
	subtitle: string;
	/** Called for each selected athlete to build a PDF entry */
	onBuildEntry: (athlete: TeamAthlete) => Promise<TeamPdfEntry<TData>>;
	/** Print action: receives all built entries */
	onPrint: (entries: TeamPdfEntry<TData>[]) => Promise<void>;
	/** Download action: receives all built entries + a suggested zip name */
	onDownload: (entries: TeamPdfEntry<TData>[], zipName: string) => Promise<void>;
	/** Base name used for the zip file: e.g. "modelo2_Equipa_A" */
	zipBaseName: string;
	/** Render extra info next to an athlete name (e.g. jersey number) */
	renderAthleteExtra?: (athlete: TeamAthlete) => React.ReactNode;
	onClose: () => void;
}

export function TeamPdfDialog<TData>({
	athletes,
	title,
	subtitle,
	onBuildEntry,
	onPrint,
	onDownload,
	zipBaseName,
	renderAthleteExtra,
	onClose,
}: TeamPdfDialogProps<TData>) {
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
		setSelected(selected.size === athletes.length ? new Set() : new Set(athletes.map((a) => a.id)));

	const buildEntries = async () => {
		const chosen = athletes.filter((a) => selected.has(a.id));
		return Promise.all(chosen.map((a) => onBuildEntry(a)));
	};

	const handlePrint = async () => {
		if (selected.size === 0) return;
		setLoading(true);
		try {
			const entries = await buildEntries();
			await onPrint(entries);
			onClose();
		} finally {
			setLoading(false);
		}
	};

	const handleDownload = async () => {
		if (selected.size === 0) return;
		setLoading(true);
		try {
			const entries = await buildEntries();
			await onDownload(entries, `${zipBaseName}.zip`);
			onClose();
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">{title}</h3>
				<p className="mt-1 text-sm text-text-light">{subtitle}</p>

				{athletes.length === 0 ? (
					<p className="mt-4 text-sm text-text-light">Nenhum atleta elegível.</p>
				) : (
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
									{renderAthleteExtra?.(a)}
								</label>
							))}
						</div>
					</div>
				)}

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
