import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AttendanceRow } from "@/api/coachAttendance";
import { PresenceRow } from "./PresenceRow";

afterEach(cleanup);

const row = (more: Partial<AttendanceRow> = {}): AttendanceRow => ({
	athleteId: "a1",
	name: "Eva Marques",
	jerseyNumber: null,
	birthYear: 2018,
	guest: false,
	trial: false,
	status: "PRESENT",
	saved: false,
	injured: false,
	note: null,
	rpe: null,
	minutes: null,
	loadAu: null,
	wellness: null,
	...more,
});

function show(
	more: Partial<AttendanceRow> = {},
	props: Partial<React.ComponentProps<typeof PresenceRow>> = {},
) {
	const onChange = vi.fn();
	const onAsk = vi.fn();
	render(
		<MemoryRouter>
			<PresenceRow
				row={row(more)}
				group="g"
				asking={false}
				onAsk={onAsk}
				onChange={onChange}
				{...props}
			/>
		</MemoryRouter>,
	);
	return { onChange, onAsk };
}

describe("PresenceRow", () => {
	it("opens the athlete's page from the name, but not for a guest or a trial child", () => {
		show();
		expect(screen.getByRole("link", { name: "Eva Marques" })).toHaveAttribute(
			"href",
			expect.stringMatching(/\/atletas\/a1$/),
		);
		cleanup();
		show({ guest: true });
		expect(screen.queryByRole("link")).toBeNull();
		expect(screen.getByText("Convidado")).toBeInTheDocument();
	});

	it("marks an absence and asks why", async () => {
		const { onChange, onAsk } = show();
		await userEvent.click(screen.getByRole("button", { name: "Eva Marques: Faltou" }));
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: "ABSENT" }));
		expect(onAsk).toHaveBeenCalledWith(true);
	});

	it.each([
		["Doença", "ILLNESS", "EXCUSED"],
		["Não avisou", "NO_NOTICE", "ABSENT"],
	])("counts %s as it should", async (label, absenceReason, status) => {
		const { onChange } = show({ status: "ABSENT" }, { asking: true });
		await userEvent.click(screen.getByRole("radio", { name: label }));
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ absenceReason, status }));
	});

	it("back to present, the reason goes, with what was written for it", async () => {
		const { onChange } = show({ status: "EXCUSED", absenceReason: "OTHER", note: "Consulta" });
		expect(screen.getByText("Faltou: Consulta")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Eva Marques: Presente" }));
		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({ status: "PRESENT", absenceReason: null, note: null }),
		);
	});

	it.each([
		[{ status: "PRESENT" }, "Presente"],
		[{ status: "LATE" }, "Chegou tarde"],
		[{ status: "ABSENT" }, "Faltou, sem motivo indicado"],
		[{ status: "EXCUSED" }, "Faltou, com justificação"],
		[{ status: "EXCUSED", absenceReason: "SCHOOL" }, "Faltou: escola"],
	] as [Partial<AttendanceRow>, string][])("reads %o as %s", (more, text) => {
		show(more, { onChange: undefined });
		expect(screen.getByText(text)).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});
});
