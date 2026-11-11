import type React from "react";
import { useState } from "react";
import type { TeamAthlete } from "@/api/teams.ts";
import { Button, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { useCheckboxSet } from "@/features/admin/shared/useCheckboxSet";
import { t } from "@/i18n";

export interface TeamPdfEntry<TData = Record<string, unknown>> {
	filename: string;
	data: TData;
}

interface TeamPdfDialogProps<TData> {
	athletes: TeamAthlete[];
	title: string;
	subtitle: string;
	onBuildEntry: (athlete: TeamAthlete) => Promise<TeamPdfEntry<TData>>;
	onPrint: (entries: TeamPdfEntry<TData>[]) => Promise<void>;
	onDownload: (entries: TeamPdfEntry<TData>[], zipName: string) => Promise<void>;
	zipBaseName: string;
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
}: Readonly<TeamPdfDialogProps<TData>>) {
	const { selected, toggle, toggleAll } = useCheckboxSet(athletes.map((a) => a.id));
	const [loading, setLoading] = useState(false);
	const downloadLabel = selected.size > 1 ? t("common.downloadZip") : t("common.downloadPdf");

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
		<Dialog open onClose={onClose} title={title} description={subtitle} maxWidth="max-w-md">
			{athletes.length === 0 ? (
				<EmptyState variant="section" message={t("admin.teams.noEligibleAthletes")} />
			) : (
				<div className="space-y-1 max-h-64 overflow-y-auto">
					<label className="flex items-center gap-2 rounded px-2 py-1.5 text-xs font-semibold text-text-light hover:bg-bg-light cursor-pointer">
						<input
							type="checkbox"
							checked={selected.size === athletes.length}
							onChange={() => toggleAll(athletes.map((a) => a.id))}
							className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
						/>
						<span>{t("admin.teams.selectAll")}</span>
					</label>
					<div className="border-t border-border pt-1">
						{athletes.map((a) => (
							<label
								key={a.id}
								className="flex items-center gap-2 rounded px-2 py-1.5 text-sm text-on-surface hover:bg-bg-light cursor-pointer"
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
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={loading}>
					{t("common.cancel")}
				</Button>
				<Button
					variant="outline"
					onClick={handlePrint}
					loading={loading}
					loadingText={t("common.processing")}
					disabled={selected.size === 0}
				>
					{t("common.print")}
				</Button>
				<Button
					onClick={handleDownload}
					loading={loading}
					loadingText={t("common.processing")}
					disabled={selected.size === 0}
				>
					{downloadLabel}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
