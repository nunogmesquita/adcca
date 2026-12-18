import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AttendanceRow } from "@/api/coachAttendance";
import { AttendanceRowCard } from "./AttendanceRowCard";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

const base: AttendanceRow = {
	athleteId: "a1",
	name: "Ana Reis",
	jerseyNumber: 7,
	birthYear: 2013,
	guest: false,
	trial: false,
	status: "PRESENT",
	saved: false,
	injured: false,
	note: null,
	rpe: null,
	loadAu: null,
	wellness: null,
};

function show(
	row: Partial<AttendanceRow> = {},
	props: Partial<React.ComponentProps<typeof AttendanceRowCard>> = {},
) {
	const onChange = vi.fn();
	render(
		<MemoryRouter initialEntries={["/treinador/equipas/t1/presencas/e1"]}>
			<ul>
				<AttendanceRowCard
					row={{ ...base, ...row }}
					minutes={90}
					effortEnabled
					wellnessEnabled={false}
					onChange={onChange}
					index={0}
					{...props}
				/>
			</ul>
		</MemoryRouter>,
	);
	return onChange;
}

describe("AttendanceRowCard", () => {
	it("shows the shirt number, the name, and one choice per status", () => {
		show();
		expect(
			screen
				.getAllByText("7")
				.some((el) => el.tagName === "SPAN" && el.className.includes("font-display")),
		).toBe(true);
		expect(screen.getByText("Ana Reis")).toBeInTheDocument();
		for (const label of ["Presente", "Falta", "Justificada", "Tarde", "Lesionado"]) {
			expect(screen.getByRole("radio", { name: label })).toBeInTheDocument();
		}
		expect(screen.getByRole("radio", { name: "Presente" })).toBeChecked();
	});

	it("asks how long a late athlete trained, starting from the whole session", () => {
		show({ status: "LATE" });
		expect(screen.getByRole("spinbutton", { name: "Minutos treinados" })).toHaveValue(90);
	});

	it("does not ask for minutes from someone on time", () => {
		show({ status: "PRESENT" });
		expect(screen.queryByRole("spinbutton", { name: "Minutos treinados" })).toBeNull();
	});

	it("changes the status", async () => {
		const onChange = show();
		await userEvent.click(screen.getByText("Justificada"));
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: "EXCUSED" }));
	});

	it("asks for effort only from those who trained, and shows the load", async () => {
		const onChange = show({ rpe: 6, loadAu: 540 });
		expect(screen.getByText(/Carga: 540 UA/)).toBeInTheDocument();
		await userEvent.click(screen.getByText("8"));
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ rpe: 8, loadAu: 720 }));
		cleanup();
		show({ status: "ABSENT" });
		expect(screen.queryByText(/Esforço percebido/)).not.toBeInTheDocument();
	});

	it("asks no effort or wellness while the training's switch is off", () => {
		show({ rpe: 6 }, { effortEnabled: false, wellnessEnabled: true });
		expect(screen.queryByText(/Esforço percebido/)).not.toBeInTheDocument();
		expect(screen.queryByText("Como chegou")).not.toBeInTheDocument();
	});

	it("shows the wellness questions only when the team uses them", () => {
		show({}, { wellnessEnabled: true });
		expect(screen.getByText("Como chegou")).toBeInTheDocument();
		expect(screen.getAllByRole("combobox")).toHaveLength(4);
		cleanup();
		show();
		expect(screen.queryByText("Como chegou")).not.toBeInTheDocument();
	});

	it("records a wellness answer", async () => {
		const onChange = show({}, { wellnessEnabled: true });
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "5");
		expect(onChange).toHaveBeenCalledWith(
			expect.objectContaining({
				wellness: { sleep: 5, fatigue: null, stress: null, soreness: null },
			}),
		);
	});

	it("links a squad player's name to their card on the squad, a guest's to their record", () => {
		show();
		expect(screen.getByRole("link", { name: "Ana Reis" }).getAttribute("href")).toContain(
			"plantel?atleta=a1",
		);
		cleanup();
		show({ guest: true });
		expect(screen.getByRole("link", { name: "Ana Reis" }).getAttribute("href")).toMatch(
			/\/atletas\/a1$/,
		);
	});

	it("shows the player's photo, and no link for a trial child", () => {
		show({ photoUrl: "https://fotos/ana.jpg" });
		expect(document.querySelector('img[src="https://fotos/ana.jpg"]')).not.toBeNull();
		cleanup();
		show({ athleteId: null, trial: true });
		expect(screen.queryByRole("link")).toBeNull();
	});

	it("marks guests, trial children and open injuries", () => {
		show({ guest: true, injured: true });
		expect(screen.getByText("Convidado")).toBeInTheDocument();
		expect(screen.getByText("Lesão em aberto")).toBeInTheDocument();
	});

	it("only offers to remove visitors", async () => {
		show();
		expect(screen.queryByRole("button", { name: /Remover/ })).not.toBeInTheDocument();
		cleanup();
		const onRemove = vi.fn();
		show({ guest: true }, { onRemove });
		await userEvent.click(screen.getByRole("button", { name: "Remover Ana Reis" }));
		expect(onRemove).toHaveBeenCalled();
	});

	it("keeps a note, opened on demand", async () => {
		const onChange = show();
		expect(screen.queryByRole("textbox")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Nota de Ana Reis" }));
		await userEvent.type(screen.getByRole("textbox", { name: /Nota/ }), "x");
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ note: "x" }));
	});

	it("closes an empty note again", async () => {
		const onChange = show();
		await userEvent.click(screen.getByRole("button", { name: "Nota de Ana Reis" }));
		await userEvent.click(screen.getByRole("button", { name: "Tirar a nota de Ana Reis" }));
		expect(screen.queryByRole("textbox")).toBeNull();
		expect(onChange).not.toHaveBeenCalled();
	});

	it("drops a written note when it is closed", async () => {
		const onChange = show({ note: "Saiu mais cedo" });
		await userEvent.click(screen.getByRole("button", { name: "Tirar a nota de Ana Reis" }));
		expect(screen.queryByRole("textbox")).toBeNull();
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ note: null }));
	});

	it("shows a saved note straight away", () => {
		show({ note: "Saiu mais cedo" });
		expect(screen.getByRole("textbox", { name: /Nota/ })).toHaveValue("Saiu mais cedo");
	});

	it("on a phone shows the status as a pill that opens the choices", async () => {
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === "(max-width: 767px)",
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		const onChange = show();
		expect(screen.queryByRole("radio", { name: "Presente" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: /Presença de Ana Reis: Presente/ }));
		await userEvent.click(screen.getByRole("button", { name: "Falta justificada" }));
		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ status: "EXCUSED" }));
	});

	it("in a lean sheet shows no shirt, effort or injured choice, only who came", () => {
		show({ rpe: 6 }, { lean: true, wellnessEnabled: true });
		expect(screen.queryByText("7")).toBeNull();
		expect(screen.queryByText("Como chegou")).toBeNull();
		expect(screen.queryByRole("radio", { name: "Lesionado" })).toBeNull();
		for (const label of ["Presente", "Falta", "Justificada", "Tarde"]) {
			expect(screen.getByRole("radio", { name: label })).toBeInTheDocument();
		}
		expect(screen.getByRole("button", { name: /Nota de/ })).toBeInTheDocument();
	});

	it("in a lean sheet still shows an injured choice that was already saved", () => {
		show({ status: "INJURED" }, { lean: true });
		expect(screen.getByRole("radio", { name: "Lesionado" })).toBeChecked();
	});
});
