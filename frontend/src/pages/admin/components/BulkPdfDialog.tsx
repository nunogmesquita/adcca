import { useMemo, useState } from "react";
import type { AthleteListItem } from "../../../api/admin";
import { fetchAthleteById } from "../../../api/admin";

export interface BulkPdfEntry<TData = Record<string, unknown>> {
	filename: string;
	data: TData;
}

export interface BulkPdfGroup {
	key: string;
	label: string;
	athleteIds: string[];
	zipName: string;
}

interface BulkPdfDialogProps<TData> {
	title: string;
	subtitle: string;
	athletes: AthleteListItem[];
	/** Convert a fetched athlete detail into a PDF entry */
	onBuildEntry: (
		listItem: AthleteListItem,
		full: Awaited<ReturnType<typeof fetchAthleteById>>,
	) => BulkPdfEntry<TData>;
	/** Print bulk */
	onPrint: (entries: BulkPdfEntry<TData>[]) => Promise<void>;
	/** Download (single PDF or ZIP) */
	onDownload: (entries: BulkPdfEntry<TData>[], zipName: string) => Promise<void>;
	/** Default zip name for global selection download */
	defaultZipName: string;
	/**
	 * Optional grouping. When provided the list is split into collapsible sections
	 * each with their own Imprimir / ZIP buttons.
	 */
	groups?: BulkPdfGroup[];
	onClose: () => void;
}

export function BulkPdfDialog<TData>({
	title,
	subtitle,
	athletes,
	onBuildEntry,
	onPrint,
	onDownload,
	defaultZipName,
	groups,
	onClose,
}: BulkPdfDialogProps<TData>) {
	const [selected, setSelected] = useState<Set<string>>(new Set(athletes.map((a) => a.id)));
	const [loading, setLoading] = useState(false);
	const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

	// Build a Map<id, AthleteListItem> for fast lookup
	const athleteMap = useMemo(() => {
		const map = new Map<string, AthleteListItem>();
		for (const a of athletes) map.set(a.id, a);
		return map;
	}, [athletes]);

	const toggle = (id: string) =>
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});

	const toggleAll = () =>
		setSelected(selected.size === athletes.length ? new Set() : new Set(athletes.map((a) => a.id)));

	const toggleGroup = (ids: string[]) =>
		setSelected((prev) => {
			const next = new Set(prev);
			const allChecked = ids.every((id) => next.has(id));
			for (const id of ids) allChecked ? next.delete(id) : next.add(id);
			return next;
		});

	const fetchEntries = async (
		ids: string[],
		onProgressCb?: (n: number) => void,
	): Promise<BulkPdfEntry<TData>[]> => {
		const entries: BulkPdfEntry<TData>[] = [];
		let i = 0;
		for (const id of ids) {
			const listItem = athleteMap.get(id);
			if (!listItem) continue;
			const full = await fetchAthleteById(id);
			entries.push(onBuildEntry(listItem, full));
			onProgressCb?.(++i);
		}
		return entries;
	};

	const run = async (ids: string[], action: (entries: BulkPdfEntry<TData>[]) => Promise<void>) => {
		if (ids.length === 0) return;
		setLoading(true);
		setProgress({ done: 0, total: ids.length });
		try {
			const entries = await fetchEntries(ids, (done) => setProgress({ done, total: ids.length }));
			await action(entries);
			onClose();
		} finally {
			setLoading(false);
			setProgress(null);
		}
	};

	const handlePrintSelection = () => run([...selected], (entries) => onPrint(entries));
	const handleDownloadSelection = () =>
		run([...selected], (entries) => onDownload(entries, defaultZipName));
	const handlePrintGroup = (ids: string[]) => run(ids, (entries) => onPrint(entries));
	const handleDownloadGroup = (ids: string[], zipName: string) =>
		run(ids, (entries) => onDownload(entries, zipName));

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">{title}</h3>
				<p className="mt-1 text-sm text-text-light">{subtitle}</p>

				{/* Global controls */}
				<div className="mt-4 flex items-center justify-between">
					<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
						<input
							type="checkbox"
							checked={selected.size === athletes.length}
							onChange={toggleAll}
							className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
						/>
						Selecionar todos ({athletes.length})
					</label>
					<div className="flex gap-1.5">
						<button
							type="button"
							disabled={loading || selected.size === 0}
							onClick={handlePrintSelection}
							className="rounded border border-border px-2.5 py-1 text-xs font-semibold text-text hover:bg-bg-light disabled:opacity-40 cursor-pointer"
						>
							Imprimir seleção
						</button>
						<button
							type="button"
							disabled={loading || selected.size === 0}
							onClick={handleDownloadSelection}
							className="rounded border border-primary bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-40 cursor-pointer"
						>
							{selected.size > 1 ? "ZIP seleção" : "PDF seleção"}
						</button>
					</div>
				</div>

				{/* Athlete list — grouped or flat */}
				<div className="mt-3 max-h-96 overflow-y-auto border-t border-border pt-3">
					{groups ? (
						<div className="space-y-3">
							{groups.map((group) => {
								const allChecked = group.athleteIds.every((id) => selected.has(id));
								const someChecked = group.athleteIds.some((id) => selected.has(id));
								return (
									<div key={group.key}>
										<div className="flex items-center justify-between mb-1">
											<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
												<input
													type="checkbox"
													checked={allChecked}
													ref={(el) => {
														if (el) el.indeterminate = someChecked && !allChecked;
													}}
													onChange={() => toggleGroup(group.athleteIds)}
													className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
												/>
												{group.label}
											</label>
											<div className="flex gap-1">
												<button
													type="button"
													disabled={loading}
													onClick={() => handlePrintGroup(group.athleteIds)}
													className="rounded px-2 py-0.5 text-[11px] font-medium text-text-light border border-border hover:bg-bg-light disabled:opacity-40 cursor-pointer"
												>
													Imprimir
												</button>
												<button
													type="button"
													disabled={loading}
													onClick={() => handleDownloadGroup(group.athleteIds, group.zipName)}
													className="rounded px-2 py-0.5 text-[11px] font-medium text-primary border border-primary/40 hover:bg-primary/5 disabled:opacity-40 cursor-pointer"
												>
													ZIP
												</button>
											</div>
										</div>
										<div className="space-y-0.5">
											{group.athleteIds.map((id) => {
												const a = athleteMap.get(id);
												if (!a) return null;
												return (
													<label
														key={id}
														className="flex items-center gap-2 rounded px-2 py-1 text-sm text-gray-800 hover:bg-bg-light cursor-pointer"
													>
														<input
															type="checkbox"
															checked={selected.has(id)}
															onChange={() => toggle(id)}
															className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
														/>
														<span className="flex-1 truncate">{a.name}</span>
													</label>
												);
											})}
										</div>
									</div>
								);
							})}
						</div>
					) : (
						<div className="space-y-0.5">
							{athletes.map((a) => (
								<label
									key={a.id}
									className="flex items-center gap-2 rounded px-2 py-1 text-sm text-gray-800 hover:bg-bg-light cursor-pointer"
								>
									<input
										type="checkbox"
										checked={selected.has(a.id)}
										onChange={() => toggle(a.id)}
										className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
									/>
									<span className="flex-1 truncate">{a.name}</span>
								</label>
							))}
						</div>
					)}
				</div>

				{progress && (
					<p className="mt-3 text-xs text-text-light">
						A processar {progress.done} / {progress.total}...
					</p>
				)}

				<div className="mt-4 flex justify-end">
					<button
						type="button"
						onClick={onClose}
						disabled={loading}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light disabled:opacity-50 cursor-pointer"
					>
						Fechar
					</button>
				</div>
			</div>
		</div>
	);
}
