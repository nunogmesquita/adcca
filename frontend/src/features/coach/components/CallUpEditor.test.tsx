import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CallUpPlayer } from "@/api/coachGames";
import type { CallUpDraft } from "../attendance/callUpDraft";
import { CallUpEditor } from "./CallUpEditor";

afterEach(cleanup);

const player = (id: string, overrides: Partial<CallUpPlayer> = {}): CallUpPlayer => ({
	athleteId: id,
	name: id,
	jerseyNumber: 7,
	position: null,
	birthYear: 2013,
	guest: false,
	called: false,
	injured: false,
	...overrides,
});

const base = (players: CallUpPlayer[], overrides: Partial<CallUpDraft> = {}): CallUpDraft => ({
	maxPlayers: "14",
	meetingTime: "",
	meetingPlace: "",
	kit: "",
	notes: "",
	players,
	...overrides,
});

function Harness({
	initial,
	recordPlayers = true,
	showBirthQuarter = false,
	onChange,
}: {
	initial: CallUpDraft;
	recordPlayers?: boolean;
	showBirthQuarter?: boolean;
	onChange?: (d: CallUpDraft) => void;
}) {
	const [draft, setDraft] = useState(initial);
	return (
		<CallUpEditor
			draft={draft}
			recordPlayers={recordPlayers}
			showBirthQuarter={showBirthQuarter}
			searchGuests={vi.fn().mockResolvedValue([])}
			onChange={(d) => {
				setDraft(d);
				onChange?.(d);
			}}
		/>
	);
}

describe("CallUpEditor", () => {
	it("moves an athlete between the two lists when tapped, and counts the called", async () => {
		render(<Harness initial={base([player("Ana"), player("Rui", { called: true })])} />);
		expect(screen.getByText("1 de 14 convocados")).toBeInTheDocument();
		const available = screen.getByRole("region", { name: "Disponíveis" });
		await userEvent.click(within(available).getByRole("button", { name: "Convocar Ana" }));
		expect(screen.getByText("2 de 14 convocados")).toBeInTheDocument();
		expect(
			within(screen.getByRole("region", { name: "Convocados" })).getByText("Ana"),
		).toBeInTheDocument();
	});

	it("warns about the EMD but never blocks the player", () => {
		render(<Harness initial={base([player("Rui", { emd: "EXPIRED" })])} showBirthQuarter />);
		expect(screen.getByText("EMD caducado")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Rui/ })).toBeEnabled();
	});

	it("blocks an injured athlete", () => {
		render(<Harness initial={base([player("Ana", { injured: true })])} />);
		expect(screen.getByRole("button", { name: "Convocar Ana" })).toBeDisabled();
		expect(screen.getByText("Lesão em aberto")).toBeInTheDocument();
	});

	it("warns but allows going over the maximum", async () => {
		render(<Harness initial={base([player("A"), player("B")], { maxPlayers: "1" })} />);
		await userEvent.click(screen.getByRole("button", { name: "Convocar A" }));
		expect(screen.queryByText(/Passou o máximo/)).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Convocar B" }));
		expect(screen.getByText(/Passou o máximo de 1/)).toBeInTheDocument();
	});

	it("reminds that a live game needs at least five players", () => {
		render(<Harness initial={base([player("A", { called: true })])} />);
		expect(
			screen.getByText("Escolha pelo menos 5 jogadores para o jogo ao vivo."),
		).toBeInTheDocument();
		cleanup();
		render(<Harness initial={base([player("A", { called: true })])} recordPlayers={false} />);
		expect(screen.queryByText(/pelo menos 5/)).not.toBeInTheDocument();
	});

	it("edits the meeting details", async () => {
		const onChange = vi.fn();
		render(<Harness initial={base([])} onChange={onChange} />);
		await userEvent.type(screen.getByLabelText(/Local de encontro/), "Pavilhão");
		await userEvent.type(screen.getByLabelText(/Equipamento/), "Vermelha");
		expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({
			meetingPlace: "Pavilhão",
			kit: "Vermelha",
		});
	});

	it("offers guests from the club, without the trial-child choice", async () => {
		render(<Harness initial={base([])} />);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar convidado" }));
		expect(screen.getByText("Adicionar à presença")).toBeInTheDocument();
		expect(screen.queryByRole("radio", { name: "Em experiência" })).not.toBeInTheDocument();
	});
});
