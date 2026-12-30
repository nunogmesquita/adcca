import { useState } from "react";
import type {
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
} from "@/api/feriasDesportivas";
import { ChoiceCards } from "@/components/form";
import { downloadCsv } from "@/components/table/csv";
import { type ExportFormat, FormatChoice } from "@/components/table/FormatChoice";
import { loadPdfTable } from "@/components/table/pdfTable";
import { FormDialog } from "@/components/ui/FormDialog";
import { openDays } from "@/features/ferias-desportivas/feriasPricing";
import { t } from "@/i18n";
import { formatDayShort } from "@/utils/dateUtils";

interface AttendanceExportDialogProps {
	edition: FeriasDesportivasEdition;
	enrollments: FeriasDesportivasEnrollmentResponse[];
	onClose: () => void;
}

type ExportMode = "matrix" | "perDay";

/**
 * The children who come: confirmed bookings only. A waiting-list booking carries the days it
 * waits for, so it must not show as present.
 */
export function attendees(
	enrollments: FeriasDesportivasEnrollmentResponse[],
): FeriasDesportivasEnrollmentResponse[] {
	return enrollments.filter((e) => e.status !== "CANCELLED" && !e.waitlisted);
}

/** Each day the edition is open, with its programme and the children who come, by name. */
function dayLists(
	edition: FeriasDesportivasEdition,
	children: readonly FeriasDesportivasEnrollmentResponse[],
) {
	const programs = new Map(edition.dailyPrograms?.map((dp) => [dp.date, dp.programName]));
	return openDays(edition).map((day) => ({
		label: formatDayShort(day),
		program: programs.get(day) ?? t("admin.feriasDesportivas.attendance.tbd"),
		children: children.filter((child) => child.selectedDays?.includes(day)),
	}));
}

const HEAD_STYLES = { fillColor: [59, 130, 246] as [number, number, number] };
const athleteCell = (child: FeriasDesportivasEnrollmentResponse) =>
	child.isAdccaAthlete ? t("common.yes") : t("common.no");

/** Exports who comes to an edition: a map of children by days, or a list for each day. */
export function AttendanceExportDialog({
	edition,
	enrollments,
	onClose,
}: Readonly<AttendanceExportDialogProps>) {
	const [mode, setMode] = useState<ExportMode>("matrix");
	const [format, setFormat] = useState<ExportFormat>("csv");

	const children = attendees(enrollments).toSorted((a, b) =>
		a.childName.localeCompare(b.childName),
	);

	async function exportMatrix() {
		const days = dayLists(edition, children);
		// The fonts of a PDF have no ✓: it would come out as an apostrophe.
		const present = format === "csv" ? "✓" : "X";
		const headers = [
			t("admin.feriasDesportivas.attendance.csvHeaderChild"),
			...days.map((day) => day.label),
		];
		const rows = [
			[t("admin.feriasDesportivas.attendance.program"), ...days.map((day) => day.program)],
			...children.map((child) => [
				child.childName,
				...days.map((day) => (day.children.includes(child) ? present : "")),
			]),
		];

		const file = `mapa-presencas-${edition.name}`;
		if (format === "csv") return downloadCsv(`${file}.csv`, headers, rows);

		const { jsPDF, autoTable } = await loadPdfTable();
		const doc = new jsPDF({ orientation: "landscape" });
		doc.setFontSize(12);
		doc.text(`${t("admin.feriasDesportivas.attendance.matrixLabel")} - ${edition.name}`, 14, 15);
		autoTable(doc, {
			head: [headers],
			body: rows,
			startY: 20,
			styles: { fontSize: 7, cellPadding: 2 },
			headStyles: HEAD_STYLES,
		});
		doc.save(`${file}.pdf`);
	}

	async function exportPerDay() {
		const days = dayLists(edition, children);
		const file = `lista-diaria-${edition.name}`;
		if (format === "csv") {
			return downloadCsv(
				`${file}.csv`,
				[
					t("admin.feriasDesportivas.attendance.csvHeaderDay"),
					t("admin.feriasDesportivas.attendance.program"),
					t("admin.feriasDesportivas.attendance.csvHeaderChild"),
					t("admin.feriasDesportivas.attendance.csvHeaderAthlete"),
				],
				days.flatMap(({ label, program, children }) => [
					...(children.length === 0
						? [[label, program, t("admin.feriasDesportivas.attendance.noEnrollments"), ""]]
						: children.map((child) => [label, program, child.childName, athleteCell(child)])),
					[label, program, `Total: ${children.length}`, ""],
					["", "", "", ""], // blank separator
				]),
			);
		}

		const { jsPDF, autoTable } = await loadPdfTable();
		const doc = new jsPDF();
		doc.setFontSize(12);
		doc.text(`${t("admin.feriasDesportivas.attendance.perDayLabel")} - ${edition.name}`, 14, 15);
		let startY = 25;

		for (const { label, program, children } of days) {
			const count = t("admin.feriasDesportivas.attendance.childrenCount", {
				count: String(children.length),
			});
			doc.setFontSize(10);
			doc.text(`${label} — ${program} (${count})`, 14, startY);
			startY += 5;

			if (children.length > 0) {
				autoTable(doc, {
					head: [
						[
							"#",
							t("admin.feriasDesportivas.attendance.csvHeaderChild"),
							t("admin.feriasDesportivas.attendance.csvHeaderAthlete"),
						],
					],
					body: children.map((child, i) => [String(i + 1), child.childName, athleteCell(child)]),
					startY,
					styles: { fontSize: 8, cellPadding: 2 },
					headStyles: HEAD_STYLES,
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
		doc.save(`${file}.pdf`);
	}

	return (
		<FormDialog
			title={t("admin.feriasDesportivas.attendance.exportTitle")}
			submitLabel={t("table.export")}
			submittingLabel={t("common.processing")}
			submitDisabled={children.length === 0}
			onSubmit={async () => {
				await (mode === "matrix" ? exportMatrix() : exportPerDay());
				onClose();
			}}
			onClose={onClose}
			maxWidth="max-w-md"
		>
			<ChoiceCards
				legend={t("admin.feriasDesportivas.attendance.exportType")}
				name="export-mode"
				options={[
					{
						value: "matrix",
						label: t("admin.feriasDesportivas.attendance.matrixLabel"),
						description: t("admin.feriasDesportivas.attendance.matrixDescription"),
					},
					{
						value: "perDay",
						label: t("admin.feriasDesportivas.attendance.perDayLabel"),
						description: t("admin.feriasDesportivas.attendance.perDayDescription"),
					},
				]}
				value={mode}
				onChange={setMode}
			/>
			<FormatChoice value={format} onChange={setFormat} />
		</FormDialog>
	);
}
