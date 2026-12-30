import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
	FeriasDesportivasEdition,
	FeriasDesportivasEnrollmentResponse,
} from "@/api/feriasDesportivas";
import { AttendanceExportDialog, attendees } from "./AttendanceExportDialog";

const files = vi.hoisted(() => ({
	downloadCsv: vi.fn(),
	loadPdfTable: vi.fn(),
	autoTable: vi.fn(),
	text: vi.fn(),
	save: vi.fn(),
}));
vi.mock("@/components/table/csv", () => ({ downloadCsv: files.downloadCsv }));
vi.mock("@/components/table/pdfTable", () => ({ loadPdfTable: files.loadPdfTable }));

class FakePdf {
	lastAutoTable = { finalY: 40 };
	setFontSize = vi.fn();
	addPage = vi.fn();
	text = files.text;
	save = files.save;
}

const edition = {
	id: "ed1",
	name: "Verão 2027",
	startDate: "2027-07-05",
	endDate: "2027-07-06",
	dailyPrograms: [{ date: "2027-07-05", programName: "Praia" }],
} as unknown as FeriasDesportivasEdition;

function booking(childName: string, selectedDays: string[], more = {}) {
	return {
		id: childName,
		childName,
		selectedDays,
		status: "INVOICED",
		waitlisted: false,
		isAdccaAthlete: false,
		...more,
	} as FeriasDesportivasEnrollmentResponse;
}
const enrollments = [
	booking("Rita", ["2027-07-05"], { isAdccaAthlete: true }),
	booking("Ana", ["2027-07-05"]),
	booking("Tomás", ["2027-07-06"], { waitlisted: true }),
];

beforeEach(() => {
	vi.clearAllMocks();
	files.loadPdfTable.mockResolvedValue({ jsPDF: FakePdf, autoTable: files.autoTable });
});
afterEach(cleanup);

function show(list = enrollments) {
	const onClose = vi.fn();
	render(<AttendanceExportDialog edition={edition} enrollments={list} onClose={onClose} />);
	return onClose;
}
const pick = (name: string | RegExp) => userEvent.click(screen.getByRole("radio", { name }));
const exportIt = () => userEvent.click(screen.getByRole("button", { name: "Exportar" }));

describe("attendees", () => {
	it("keeps confirmed bookings only: not the cancelled ones, nor the days on the waiting list", () => {
		const list = [
			booking("confirmed", []),
			booking("waiting", [], { status: "PENDING", waitlisted: true }),
			booking("cancelled", [], { status: "CANCELLED" }),
		];

		expect(attendees(list).map((b) => b.id)).toEqual(["confirmed"]);
	});
});

describe("AttendanceExportDialog", () => {
	it("downloads the map: a row for each child, a column for each day", async () => {
		const onClose = show();

		await exportIt();

		await waitFor(() => expect(onClose).toHaveBeenCalled());
		expect(files.downloadCsv).toHaveBeenCalledWith(
			"mapa-presencas-Verão 2027.csv",
			["Criança", "segunda, 5/07", "terça, 6/07"],
			[
				["Programa", "Praia", "Por definir"],
				["Ana", "✓", ""],
				["Rita", "✓", ""],
			],
		);
	});

	it("marks who comes with an X in the PDF, whose fonts have no tick", async () => {
		show();

		await pick("PDF");
		await exportIt();

		await waitFor(() => expect(files.save).toHaveBeenCalledWith("mapa-presencas-Verão 2027.pdf"));
		expect(files.autoTable.mock.calls[0]?.[1].body).toEqual([
			["Programa", "Praia", "Por definir"],
			["Ana", "X", ""],
			["Rita", "X", ""],
		]);
	});

	it("downloads who comes on each day, with the total", async () => {
		show();

		await pick(/^Lista por dia/);
		await exportIt();

		await waitFor(() => expect(files.downloadCsv).toHaveBeenCalled());
		expect(files.downloadCsv).toHaveBeenCalledWith(
			"lista-diaria-Verão 2027.csv",
			["Dia", "Programa", "Criança", "Atleta ADCCA"],
			[
				["segunda, 5/07", "Praia", "Ana", "Não"],
				["segunda, 5/07", "Praia", "Rita", "Sim"],
				["segunda, 5/07", "Praia", "Total: 2", ""],
				["", "", "", ""],
				["terça, 6/07", "Por definir", "(sem inscrições)", ""],
				["terça, 6/07", "Por definir", "Total: 0", ""],
				["", "", "", ""],
			],
		);
	});

	it("draws the same lists as a PDF", async () => {
		show();

		await pick(/^Lista por dia/);
		await pick("PDF");
		await exportIt();

		await waitFor(() => expect(files.save).toHaveBeenCalledWith("lista-diaria-Verão 2027.pdf"));
		expect(files.text).toHaveBeenCalledWith("segunda, 5/07 — Praia (2 crianças)", 14, 25);
		expect(files.text).toHaveBeenCalledWith("terça, 6/07 — Por definir (0 crianças)", 14, 50);
		expect(files.autoTable).toHaveBeenCalledOnce();
		expect(files.autoTable.mock.calls[0]?.[1].body).toEqual([
			["1", "Ana", "Não"],
			["2", "Rita", "Sim"],
		]);
	});

	it("has nothing to export when nobody is confirmed", () => {
		show([]);

		expect(screen.getByRole("button", { name: "Exportar" })).toBeDisabled();
	});
});
