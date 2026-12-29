import type React from "react";
import { useState } from "react";
import { type AthleteDetail, fetchAthleteById } from "@/api/athletes";
import type { TeamAthlete } from "@/api/teams.ts";
import { Button, Dialog, DialogFooter, EmptyState } from "@/components/ui";
import { BulkSelectionList } from "@/features/admin/shared/BulkSelectionList";
import { useCheckboxSet } from "@/features/admin/shared/useCheckboxSet";
import { t } from "@/i18n";
import type { PdfForm } from "@/utils/pdfForms";

interface TeamPdfDialogProps<TData> {
	readonly athletes: readonly TeamAthlete[];
	readonly title: string;
	readonly subtitle: string;
	readonly form: PdfForm<TData>;
	/** What the form prints for an athlete, from their place in the team and their full record. */
	readonly dataOf: (row: TeamAthlete, athlete: AthleteDetail) => TData;
	readonly zipName: string;
	/** A note at the end of an athlete's row. */
	readonly note?: (athlete: TeamAthlete) => React.ReactNode;
	readonly onClose: () => void;
}

/** Fills one of the club's forms for a team's athletes, to print or to download. */
export function TeamPdfDialog<TData>({
	athletes,
	title,
	subtitle,
	form,
	dataOf,
	zipName,
	note,
	onClose,
}: TeamPdfDialogProps<TData>) {
	const selection = useCheckboxSet(athletes.map((a) => a.id));
	const [loading, setLoading] = useState(false);
	const chosen = athletes.filter((a) => selection.selected.has(a.id));

	const run = async (action: (data: TData[]) => Promise<void>) => {
		setLoading(true);
		try {
			await action(
				await Promise.all(chosen.map(async (a) => dataOf(a, await fetchAthleteById(a.id)))),
			);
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
				<BulkSelectionList items={athletes} selection={selection} note={note} />
			)}
			<DialogFooter>
				<Button variant="outline" onClick={onClose} disabled={loading}>
					{t("common.cancel")}
				</Button>
				<Button
					variant="outline"
					onClick={() => run(form.print)}
					loading={loading}
					loadingText={t("common.processing")}
					disabled={chosen.length === 0}
				>
					{t("common.print")}
				</Button>
				<Button
					onClick={() => run((data) => form.download(data, zipName))}
					loading={loading}
					loadingText={t("common.processing")}
					disabled={chosen.length === 0}
				>
					{t(chosen.length > 1 ? "common.downloadZip" : "common.downloadPdf")}
				</Button>
			</DialogFooter>
		</Dialog>
	);
}
