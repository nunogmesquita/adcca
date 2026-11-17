import { useState } from "react";
import { CheckboxField } from "@/components/form/CheckboxField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { a4Assets } from "../print/a4Assets";
import { canShareFiles, downloadPdf, printPdf, sharePdf } from "../print/a4Output";
import type { A4Sheet, SheetOptions } from "../print/a4Sheet";
import { pdfSheet } from "../print/pdfSheet";

type Option = keyof SheetOptions;

export interface A4SheetChoice {
	readonly id: string;
	readonly label: string;
	readonly hint: string;
	readonly landscape: boolean;
	/** The name the file is saved under, without ".pdf". */
	readonly fileName: string;
	/** What the coach can choose for this sheet. */
	readonly options: readonly Option[];
	/** Draws the sheet. Runs when asked for, so it can fetch what it needs. */
	readonly draw: (sheet: A4Sheet, options: SheetOptions) => void | Promise<void>;
}

interface A4ExportDialogProps {
	readonly sheets: readonly A4SheetChoice[];
	readonly onClose: () => void;
}

const OPTION_LABEL = {
	diagrams: "coach.print.withDiagrams",
	handFill: "coach.print.withHandFill",
	internalNotes: "coach.print.withNotes",
} as const;

/** Picks a planning sheet and what goes on it, then downloads, prints or shares the PDF. */
export function A4ExportDialog({ sheets, onClose }: A4ExportDialogProps) {
	const [id, setId] = useState(sheets[0]?.id);
	const [options, setOptions] = useState<SheetOptions>({
		diagrams: true,
		handFill: true,
		internalNotes: false,
	});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const sheet = sheets.find((s) => s.id === id) ?? sheets[0];
	if (!sheet) return null;

	const make = async (output: (blob: Blob, name: string) => void | Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			const page = await pdfSheet(sheet.landscape, await a4Assets());
			await sheet.draw(page, options);
			await output(page.blob(), `${sheet.fileName}.pdf`);
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.print.error"));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.print.title")}>
			<div className="space-y-4">
				{error && <Alert>{error}</Alert>}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_150px]">
					<div className="space-y-3">
						{sheets.length > 1 && (
							<div className="space-y-1">
								{sheets.map((choice) => (
									<button
										key={choice.id}
										type="button"
										aria-pressed={choice.id === sheet.id}
										onClick={() => setId(choice.id)}
										className={`block min-h-13 w-full cursor-pointer border px-3 py-2 text-left text-sm font-semibold ${
											choice.id === sheet.id
												? "border-navy-fill bg-navy-fill text-on-navy-fill"
												: "border-border bg-surface text-on-surface"
										}`}
									>
										{choice.label}
										<small className="block text-[13px] font-normal">{choice.hint}</small>
									</button>
								))}
							</div>
						)}
						{sheet.options.length > 0 && (
							<div className="space-y-1">
								<p className="text-sm font-medium text-on-surface">{t("coach.print.include")}</p>
								{sheet.options.map((option) => (
									<CheckboxField
										key={option}
										label={t(OPTION_LABEL[option])}
										checked={options[option]}
										onChange={(checked) => setOptions({ ...options, [option]: checked })}
									/>
								))}
							</div>
						)}
					</div>
					<div className="flex flex-col items-center justify-center gap-2 bg-surface-container p-3">
						<div
							aria-hidden="true"
							className={`flex flex-col gap-1 bg-white p-2 shadow-[0_0_0_1px_#d4d4d8] ${
								sheet.landscape ? "h-[86px] w-[122px]" : "h-[122px] w-[86px]"
							}`}
						>
							<i className="block h-3 bg-primary" />
							<i className="block h-1 bg-surface-container-high" />
							<i className="block flex-1 bg-surface-container-high" />
						</div>
						<p className="text-center text-[13px] text-text-light">
							{t(sheet.landscape ? "coach.print.landscape" : "coach.print.portrait")}
						</p>
					</div>
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={onClose} disabled={busy}>
						{t("common.cancel")}
					</Button>
					{canShareFiles() && (
						<Button variant="outline" disabled={busy} onClick={() => make(sharePdf)}>
							{t("coach.print.share")}
						</Button>
					)}
					<Button variant="outline" disabled={busy} onClick={() => make((blob) => printPdf(blob))}>
						{t("coach.print.print")}
					</Button>
					<Button disabled={busy} onClick={() => make(downloadPdf)}>
						{t("coach.print.download")}
					</Button>
				</DialogFooter>
			</div>
		</Dialog>
	);
}
