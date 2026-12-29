import { useState } from "react";
import { type AthleteDetail, type AthleteListItem, fetchAthleteById } from "@/api/athletes";
import { Button, Dialog } from "@/components/ui";
import { t } from "@/i18n";
import type { PdfForm } from "@/utils/pdfForms";
import { BulkSelectionList, type SelectionGroup } from "./BulkSelectionList";
import { useCheckboxSet } from "./useCheckboxSet";

interface BulkPdfDialogProps<TData> {
	readonly title: string;
	readonly subtitle: string;
	readonly athletes: readonly AthleteListItem[];
	readonly form: PdfForm<TData>;
	/** What the form prints for an athlete, from their row in the list and their full record. */
	readonly dataOf: (row: AthleteListItem, athlete: AthleteDetail) => TData;
	/** The ZIP of everything ticked. */
	readonly zipName: string;
	/** Sections with their own Imprimir and ZIP buttons. */
	readonly groups: readonly SelectionGroup<AthleteListItem>[];
	readonly onClose: () => void;
}

/** Fills one of the club's forms for many athletes, to print or to download. */
export function BulkPdfDialog<TData>({
	title,
	subtitle,
	athletes,
	form,
	dataOf,
	zipName,
	groups,
	onClose,
}: BulkPdfDialogProps<TData>) {
	const selection = useCheckboxSet(athletes.map((a) => a.id));
	const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
	const chosen = athletes.filter((a) => selection.selected.has(a.id));

	const run = async (
		rows: readonly AthleteListItem[],
		action: (data: TData[]) => Promise<void>,
	) => {
		setProgress({ done: 0, total: rows.length });
		try {
			const data: TData[] = [];
			for (const row of rows) {
				data.push(dataOf(row, await fetchAthleteById(row.id)));
				setProgress({ done: data.length, total: rows.length });
			}
			await action(data);
			onClose();
		} finally {
			setProgress(null);
		}
	};
	const download = (rows: readonly AthleteListItem[], name: string) =>
		run(rows, (data) => form.download(data, name));

	return (
		<Dialog open onClose={onClose} title={title} description={subtitle}>
			<BulkSelectionList
				items={athletes}
				selection={selection}
				groups={groups}
				actions={
					<div className="flex gap-1.5">
						<Button
							variant="outline"
							size="sm"
							disabled={progress !== null || chosen.length === 0}
							onClick={() => run(chosen, form.print)}
						>
							{t("admin.shared.printSelection")}
						</Button>
						<Button
							size="sm"
							disabled={progress !== null || chosen.length === 0}
							onClick={() => download(chosen, zipName)}
						>
							{t(chosen.length > 1 ? "admin.shared.zipSelection" : "admin.shared.pdfSelection")}
						</Button>
					</div>
				}
				groupActions={(group) => (
					<div className="flex gap-1">
						<Button
							variant="outline"
							size="sm"
							disabled={progress !== null}
							onClick={() => run(group.items, form.print)}
						>
							{t("common.print")}
						</Button>
						<Button
							size="sm"
							disabled={progress !== null}
							onClick={() => download(group.items, group.zipName)}
						>
							{group.items.length > 1 ? "ZIP" : "PDF"}
						</Button>
					</div>
				)}
			/>

			{progress && (
				<p className="mt-3 text-xs text-text-light">
					{t("admin.shared.processing", {
						done: String(progress.done),
						total: String(progress.total),
					})}
				</p>
			)}

			<div className="mt-4 flex justify-end">
				<Button variant="outline" onClick={onClose} disabled={progress !== null}>
					{t("common.close")}
				</Button>
			</div>
		</Dialog>
	);
}
