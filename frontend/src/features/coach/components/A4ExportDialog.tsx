import { useState } from "react";
import { CheckboxField } from "@/components/form/CheckboxField";
import { SelectField } from "@/components/form/SelectField";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { downloadBlob, printPdf } from "@/utils/pdfUtils";
import { a4Assets } from "../print/a4Assets";
import type { A4Sheet, SheetOptions } from "../print/a4Sheet";
import { pdfSheet } from "../print/pdfSheet";

type Option = keyof SheetOptions;

/** One week or month a sheet can be made for. */
export interface A4Period {
	readonly value: string;
	readonly label: string;
	/** The name the file is saved under, without ".pdf". */
	readonly fileName: string;
}

export interface A4SheetChoice {
	readonly id: string;
	readonly label: string;
	readonly hint: string;
	readonly landscape: boolean;
	/** The name the file is saved under, without ".pdf". */
	readonly fileName: string;
	/** What the coach can choose for this sheet. */
	readonly options: readonly Option[];
	/** The weeks or months the coach can pick from, when the sheet is of one of them. */
	readonly periods?: {
		readonly label: string;
		readonly choices: readonly A4Period[];
		/** The one in view, picked at first. */
		readonly initial: string;
	};
	/** Draws the sheet, for the picked period if it has any. Runs when asked for, so it can fetch. */
	readonly draw: (sheet: A4Sheet, options: SheetOptions, period?: string) => void | Promise<void>;
}

interface A4ExportDialogProps {
	readonly sheets: readonly A4SheetChoice[];
	/** The sheet picked at first, such as the view the coach is on; the first one when absent. */
	readonly initial?: string;
	readonly onClose: () => void;
}

const OPTION_LABEL = {
	diagrams: "coach.print.withDiagrams",
} as const;

/** Picks a planning sheet, its week or month and what goes on it, then downloads or prints the PDF. */
export function A4ExportDialog({ sheets, initial, onClose }: A4ExportDialogProps) {
	const [id, setId] = useState(initial ?? sheets[0]?.id);
	const [options, setOptions] = useState<SheetOptions>({
		diagrams: true,
	});
	const [picked, setPicked] = useState<Record<string, string>>({});
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const sheet = sheets.find((s) => s.id === id) ?? sheets[0];
	if (!sheet) return null;
	const period = sheet.periods
		? (sheet.periods.choices.find(
				(c) => c.value === (picked[sheet.id] ?? sheet.periods?.initial),
			) ?? sheet.periods.choices[0])
		: undefined;

	const make = async (output: (blob: Blob, name: string) => void | Promise<void>) => {
		setBusy(true);
		setError(null);
		try {
			const page = await pdfSheet(sheet.landscape, await a4Assets());
			await sheet.draw(page, options, period?.value);
			await output(page.blob(), `${period?.fileName ?? sheet.fileName}.pdf`);
		} catch (err) {
			setError(errorMessage(err, t("coach.print.error")));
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
						{sheet.periods && period && (
							<SelectField
								label={sheet.periods.label}
								value={period.value}
								options={sheet.periods.choices.map((c) => ({ value: c.value, label: c.label }))}
								onChange={(value) => setPicked({ ...picked, [sheet.id]: value })}
							/>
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
					<Button variant="outline" disabled={busy} onClick={() => make((blob) => printPdf(blob))}>
						{t("coach.print.print")}
					</Button>
					<Button disabled={busy} onClick={() => make(downloadBlob)}>
						{t("coach.print.download")}
					</Button>
				</DialogFooter>
			</div>
		</Dialog>
	);
}
