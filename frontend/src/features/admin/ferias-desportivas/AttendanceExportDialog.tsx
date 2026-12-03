import { useState } from "react";
import type {
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
} from "@/api/feriasDesportivas";
import { csvRow } from "@/components/table/csv";
import { loadPdfTable } from "@/components/table/pdfTable";
import { Button, Dialog } from "@/components/ui";
import { openDays } from "@/features/ferias-desportivas/feriasPricing";
import { t } from "@/i18n";
import { formatDayShort } from "@/utils/dateUtils";

interface AttendanceExportDialogProps {
	edition: FeriasDesportivasEdition;
	enrollments: FeriasDesportivasEnrollmentResponse[];
	onClose: () => void;
}

type ExportMode = "matrix" | "perDay";
type ExportFormat = "csv" | "pdf";

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
	const csvContent = [csvRow(headers, ","), ...rows.map((row) => csvRow(row, ","))].join("\n");

	const blob = new Blob([`\uFEFF${csvContent}`], { type: "text/csv;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.click();
	URL.revokeObjectURL(url);
}

/**
 * The children who come: confirmed bookings only. A waiting-list booking carries the days it
 * waits for, so it must not show as present.
 */
export function attendees(
	enrollments: FeriasDesportivasEnrollmentResponse[],
): FeriasDesportivasEnrollmentResponse[] {
	return enrollments.filter((e) => e.status !== "CANCELLED" && !e.waitlisted);
}

export function AttendanceExportDialog({
	edition,
	enrollments,
	onClose,
}: Readonly<AttendanceExportDialogProps>) {
	const [mode, setMode] = useState<ExportMode>("matrix");
	const [format, setFormat] = useState<ExportFormat>("csv");

	const activeEnrollments = attendees(enrollments);
	const allDays = openDays(edition);
	const programMap = new Map((edition.dailyPrograms ?? []).map((dp) => [dp.date, dp.programName]));

	const tbd = t("admin.feriasDesportivas.attendance.tbd");

	async function exportMatrix() {
		const headers = [
			t("admin.feriasDesportivas.attendance.csvHeaderChild"),
			...allDays.map(formatDayShort),
		];
		const rows = activeEnrollments
			.toSorted((a, b) => a.childName.localeCompare(b.childName))
			.map((e) => [
				e.childName,
				...allDays.map((day) => (e.selectedDays?.includes(day) ? "✓" : "")),
			]);

		// Add program row at the top
		const programRow = [
			t("admin.feriasDesportivas.attendance.program"),
			...allDays.map((d) => programMap.get(d) ?? tbd),
		];

		if (format === "csv") {
			downloadCSV(`mapa-presencas-${edition.name}.csv`, headers, [programRow, ...rows]);
		} else {
			const { jsPDF, autoTable } = await loadPdfTable();
			const doc = new jsPDF({ orientation: "landscape" });
			doc.setFontSize(12);
			doc.text(`${t("admin.feriasDesportivas.attendance.matrixLabel")} - ${edition.name}`, 14, 15);
			autoTable(doc, {
				head: [headers],
				body: [programRow, ...rows],
				startY: 20,
				styles: { fontSize: 7, cellPadding: 2 },
				headStyles: { fillColor: [59, 130, 246] },
			});
			doc.save(`mapa-presencas-${edition.name}.pdf`);
		}
		onClose();
	}

	async function exportPerDay() {
		if (format === "csv") {
			const headers = [
				t("admin.feriasDesportivas.attendance.csvHeaderDay"),
				t("admin.feriasDesportivas.attendance.program"),
				t("admin.feriasDesportivas.attendance.csvHeaderChild"),
				t("admin.feriasDesportivas.attendance.csvHeaderAthlete"),
			];
			const rows: string[][] = [];
			for (const day of allDays) {
				const dayLabel = formatDayShort(day);
				const program = programMap.get(day) ?? tbd;
				const childrenForDay = activeEnrollments
					.filter((e) => e.selectedDays?.includes(day))
					.sort((a, b) => a.childName.localeCompare(b.childName));

				if (childrenForDay.length === 0) {
					rows.push([dayLabel, program, t("admin.feriasDesportivas.attendance.noEnrollments"), ""]);
				} else {
					for (const child of childrenForDay) {
						rows.push([
							dayLabel,
							program,
							child.childName,
							child.isAdccaAthlete ? t("common.yes") : t("common.no"),
						]);
					}
				}
				// Add count row
				rows.push([dayLabel, program, `Total: ${childrenForDay.length}`, ""], ["", "", "", ""]); // blank separator
			}
			downloadCSV(`lista-diaria-${edition.name}.csv`, headers, rows);
		} else {
			const { jsPDF, autoTable } = await loadPdfTable();
			const doc = new jsPDF();
			doc.setFontSize(12);
			doc.text(`${t("admin.feriasDesportivas.attendance.perDayLabel")} - ${edition.name}`, 14, 15);
			let startY = 25;

			for (const day of allDays) {
				const dayLabel = formatDayShort(day);
				const program = programMap.get(day) ?? tbd;
				const childrenForDay = activeEnrollments
					.filter((e) => e.selectedDays?.includes(day))
					.sort((a, b) => a.childName.localeCompare(b.childName));

				doc.setFontSize(10);
				doc.text(
					`${dayLabel} — ${program} (${t("admin.feriasDesportivas.attendance.childrenCount", { count: String(childrenForDay.length) })})`,
					14,
					startY,
				);
				startY += 5;

				if (childrenForDay.length > 0) {
					autoTable(doc, {
						head: [
							[
								"#",
								t("admin.feriasDesportivas.attendance.csvHeaderChild"),
								t("admin.feriasDesportivas.attendance.csvHeaderAthlete"),
							],
						],
						body: childrenForDay.map((child, i) => [
							String(i + 1),
							child.childName,
							child.isAdccaAthlete ? t("common.yes") : t("common.no"),
						]),
						startY,
						styles: { fontSize: 8, cellPadding: 2 },
						headStyles: { fillColor: [59, 130, 246] },
						margin: { left: 14 },
					});
					startY =
						(doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
				} else {
					startY += 8;
				}

				// Page break if needed
				if (startY > 260) {
					doc.addPage();
					startY = 15;
				}
			}
			doc.save(`lista-diaria-${edition.name}.pdf`);
		}
		onClose();
	}

	function handleExport() {
		if (mode === "matrix") {
			void exportMatrix();
		} else {
			void exportPerDay();
		}
	}

	return (
		<Dialog
			open={true}
			onClose={onClose}
			title={t("admin.feriasDesportivas.attendance.exportTitle")}
			maxWidth="max-w-md"
		>
			<div className="space-y-4">
				<div>
					<p className="block text-sm font-medium text-on-surface-variant mb-2">
						{t("admin.feriasDesportivas.attendance.exportType")}
					</p>
					<div className="space-y-2">
						<label className="flex items-start gap-3 cursor-pointer rounded-lg border border-border p-3 hover:bg-surface-dim">
							<input
								type="radio"
								name="mode"
								checked={mode === "matrix"}
								onChange={() => setMode("matrix")}
								className="mt-0.5"
							/>
							<div>
								<span className="text-sm font-medium text-on-surface">
									{t("admin.feriasDesportivas.attendance.matrixLabel")}
								</span>
								<p className="text-xs text-text-light">
									{t("admin.feriasDesportivas.attendance.matrixDescription")}
								</p>
							</div>
						</label>
						<label className="flex items-start gap-3 cursor-pointer rounded-lg border border-border p-3 hover:bg-surface-dim">
							<input
								type="radio"
								name="mode"
								checked={mode === "perDay"}
								onChange={() => setMode("perDay")}
								className="mt-0.5"
							/>
							<div>
								<span className="text-sm font-medium text-on-surface">
									{t("admin.feriasDesportivas.attendance.perDayLabel")}
								</span>
								<p className="text-xs text-text-light">
									{t("admin.feriasDesportivas.attendance.perDayDescription")}
								</p>
							</div>
						</label>
					</div>
				</div>

				<div>
					<p className="block text-sm font-medium text-on-surface-variant mb-2">
						{t("admin.feriasDesportivas.attendance.formatLabel")}
					</p>
					<div className="flex gap-3">
						<label className="flex items-center gap-2 cursor-pointer">
							<input
								type="radio"
								name="format"
								checked={format === "csv"}
								onChange={() => setFormat("csv")}
							/>
							<span className="text-sm">CSV</span>
						</label>
						<label className="flex items-center gap-2 cursor-pointer">
							<input
								type="radio"
								name="format"
								checked={format === "pdf"}
								onChange={() => setFormat("pdf")}
							/>
							<span className="text-sm">PDF</span>
						</label>
					</div>
				</div>

				<div className="flex justify-end gap-2 pt-2">
					<Button variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button onClick={handleExport} disabled={activeEnrollments.length === 0}>
						{t("table.export")}
					</Button>
				</div>
			</div>
		</Dialog>
	);
}
