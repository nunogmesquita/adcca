import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { useState } from "react";
import type {
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
} from "@/api/feriasDesportivas";
import { Button, Dialog } from "@/components/ui";

interface AttendanceExportDialogProps {
	edition: FeriasDesportivasEdition;
	enrollments: FeriasDesportivasEnrollmentResponse[];
	onClose: () => void;
}

type ExportMode = "matrix" | "perDay";
type ExportFormat = "csv" | "pdf";

function getWeekdaysInRange(startDate: string, endDate: string): string[] {
	const start = new Date(startDate);
	const end = new Date(endDate);
	const days: string[] = [];
	const current = new Date(start);
	while (current <= end) {
		const dow = current.getDay();
		if (dow >= 1 && dow <= 5) {
			days.push(current.toISOString().slice(0, 10));
		}
		current.setDate(current.getDate() + 1);
	}
	return days;
}

function formatDayShort(dateStr: string): string {
	const date = new Date(dateStr);
	return date.toLocaleDateString("pt-PT", { weekday: "short", day: "numeric", month: "short" });
}

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
	const csvContent = [
		headers.join(","),
		...rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")),
	].join("\n");

	const blob = new Blob([`\uFEFF${csvContent}`], { type: "text/csv;charset=utf-8;" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.click();
	URL.revokeObjectURL(url);
}

export function AttendanceExportDialog({
	edition,
	enrollments,
	onClose,
}: Readonly<AttendanceExportDialogProps>) {
	const [mode, setMode] = useState<ExportMode>("matrix");
	const [format, setFormat] = useState<ExportFormat>("csv");

	// Only non-cancelled enrollments
	const activeEnrollments = enrollments.filter((e) => e.status !== "CANCELLED");
	const allDays = getWeekdaysInRange(edition.startDate, edition.endDate);
	const programMap = new Map((edition.dailyPrograms ?? []).map((dp) => [dp.date, dp.programName]));

	function exportMatrix() {
		const headers = ["Criança", ...allDays.map(formatDayShort)];
		const rows = activeEnrollments
			.toSorted((a, b) => a.childName.localeCompare(b.childName))
			.map((e) => [
				e.childName,
				...allDays.map((day) => (e.selectedDays?.includes(day) ? "✓" : "")),
			]);

		// Add program row at the top
		const programRow = ["Programa", ...allDays.map((d) => programMap.get(d) ?? "Por definir")];

		if (format === "csv") {
			downloadCSV(`mapa-presencas-${edition.name}.csv`, headers, [programRow, ...rows]);
		} else {
			const doc = new jsPDF({ orientation: "landscape" });
			doc.setFontSize(12);
			doc.text(`Mapa de Presenças - ${edition.name}`, 14, 15);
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

	function exportPerDay() {
		if (format === "csv") {
			const headers = ["Dia", "Programa", "Criança", "Atleta ADCCA"];
			const rows: string[][] = [];
			for (const day of allDays) {
				const dayLabel = formatDayShort(day);
				const program = programMap.get(day) ?? "Por definir";
				const childrenForDay = activeEnrollments
					.filter((e) => e.selectedDays?.includes(day))
					.sort((a, b) => a.childName.localeCompare(b.childName));

				if (childrenForDay.length === 0) {
					rows.push([dayLabel, program, "(sem inscrições)", ""]);
				} else {
					for (const child of childrenForDay) {
						rows.push([dayLabel, program, child.childName, child.isAdccaAthlete ? "Sim" : "Não"]);
					}
				}
				// Add count row
				rows.push([dayLabel, program, `Total: ${childrenForDay.length}`, ""], ["", "", "", ""]); // blank separator
			}
			downloadCSV(`lista-diaria-${edition.name}.csv`, headers, rows);
		} else {
			const doc = new jsPDF();
			doc.setFontSize(12);
			doc.text(`Lista Diária - ${edition.name}`, 14, 15);
			let startY = 25;

			for (const day of allDays) {
				const dayLabel = formatDayShort(day);
				const program = programMap.get(day) ?? "Por definir";
				const childrenForDay = activeEnrollments
					.filter((e) => e.selectedDays?.includes(day))
					.sort((a, b) => a.childName.localeCompare(b.childName));

				doc.setFontSize(10);
				doc.text(`${dayLabel} — ${program} (${childrenForDay.length} crianças)`, 14, startY);
				startY += 5;

				if (childrenForDay.length > 0) {
					autoTable(doc, {
						head: [["#", "Criança", "Atleta ADCCA"]],
						body: childrenForDay.map((child, i) => [
							String(i + 1),
							child.childName,
							child.isAdccaAthlete ? "Sim" : "Não",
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
			exportMatrix();
		} else {
			exportPerDay();
		}
	}

	return (
		<Dialog open={true} onClose={onClose} title="Exportar Mapa de Presenças" maxWidth="max-w-md">
			<div className="space-y-4">
				<div>
					<p className="block text-sm font-medium text-gray-700 mb-2">Tipo de exportação</p>
					<div className="space-y-2">
						<label
							aria-label="Mapa de presenças (matriz)"
							className="flex items-start gap-3 cursor-pointer rounded-lg border border-border p-3 hover:bg-gray-50"
						>
							<input
								type="radio"
								name="mode"
								checked={mode === "matrix"}
								onChange={() => setMode("matrix")}
								className="mt-0.5"
							/>
							<div>
								<span className="text-sm font-medium text-gray-800">
									Mapa de presenças (matriz)
								</span>
								<p className="text-xs text-text-light">
									Linhas = crianças, Colunas = dias. Visão geral de quem está presente em cada dia.
								</p>
							</div>
						</label>
						<label
							aria-label="Lista por dia"
							className="flex items-start gap-3 cursor-pointer rounded-lg border border-border p-3 hover:bg-gray-50"
						>
							<input
								type="radio"
								name="mode"
								checked={mode === "perDay"}
								onChange={() => setMode("perDay")}
								className="mt-0.5"
							/>
							<div>
								<span className="text-sm font-medium text-gray-800">Lista por dia</span>
								<p className="text-xs text-text-light">
									Para cada dia: programa, lista de crianças e contagem total.
								</p>
							</div>
						</label>
					</div>
				</div>

				<div>
					<p className="block text-sm font-medium text-gray-700 mb-2">Formato</p>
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
					<Button variant="ghost" onClick={onClose}>
						Cancelar
					</Button>
					<Button onClick={handleExport} disabled={activeEnrollments.length === 0}>
						Exportar
					</Button>
				</div>
			</div>
		</Dialog>
	);
}
