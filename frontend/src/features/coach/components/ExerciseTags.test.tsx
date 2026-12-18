import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_DETAILS } from "@/api/coachLibrary";
import { ExerciseTags } from "./ExerciseTags";

vi.mock("../referencial/useReferencial", () => ({
	useReferencial: () => ({
		moments: [
			{ code: "ORGANIZACAO_OFENSIVA", name: "Organização ofensiva" },
			{ code: "ORGANIZACAO_DEFENSIVA", name: "Organização defensiva" },
		],
		principles: [
			{ code: "O1", name: "Penetração", side: "OFFENSIVE", fundamentos: ["F1"] },
			{ code: "O2", name: "Cobertura ofensiva", side: "OFFENSIVE", fundamentos: ["F2"] },
			{ code: "O3", name: "Mobilidade", side: "OFFENSIVE", fundamentos: ["F2"] },
			{ code: "D1", name: "Contenção", side: "DEFENSIVE", fundamentos: ["F3"] },
		],
		fundamentos: [
			{ code: "F1", name: "Criar linhas de passe" },
			{ code: "F2", name: "Superioridade numérica" },
			{ code: "F3", name: "Fechar linhas de passe" },
		],
		actions: [
			{ code: "A1", name: "Passe", grouping: "INDIVIDUAL_OFFENSIVE" },
			{ code: "A2", name: "Desarme", grouping: "INDIVIDUAL_DEFENSIVE" },
			{ code: "A3", name: "Tabela", grouping: "COLLECTIVE_OFFENSIVE" },
			{ code: "C1", name: "Sistemas de jogo", grouping: "COLLECTIVE_COMPLEX" },
			{ code: "G1", name: "Defesas", grouping: "GOALKEEPER" },
		],
	}),
}));

afterEach(cleanup);

function show(details = NO_DETAILS) {
	const onChange = vi.fn();
	render(<ExerciseTags details={details} onChange={onChange} />);
	return onChange;
}

describe("ExerciseTags", () => {
	it("offers every princípio, and asks no moment, category or task type", () => {
		show({ ...NO_DETAILS, moment: "ORGANIZACAO_DEFENSIVA" });
		expect(screen.getByRole("button", { name: "Contenção" })).toBeTruthy();
		expect(screen.getByRole("button", { name: "Penetração" })).toBeTruthy();
		expect(screen.queryByRole("combobox")).toBeNull();
	});

	it("splits the princípios into offensive and defensive, and a pick keeps the other side's", async () => {
		const onChange = show({ ...NO_DETAILS, principles: ["D1"] });
		const offensive = screen.getByRole("group", { name: "Ofensivos" });
		const defensive = screen.getByRole("group", { name: "Defensivos" });
		expect(within(offensive).getByRole("button", { name: "Penetração" })).toBeTruthy();
		expect(within(defensive).getByRole("button", { name: "Contenção" })).toBeTruthy();
		expect(within(offensive).queryByRole("button", { name: "Contenção" })).toBeNull();

		await userEvent.click(within(offensive).getByRole("button", { name: "Penetração" }));
		expect(onChange.mock.calls[0]?.[0]).toMatchObject({ principles: ["D1", "O1"] });
	});

	it("groups the ações by their type in the Referencial, and a pick keeps the other groups'", async () => {
		const onChange = show({ ...NO_DETAILS, actions: ["A2"] });
		const individual = screen.getByRole("group", { name: "Individuais ofensivas" });
		expect(within(individual).getByRole("button", { name: "Passe" })).toBeTruthy();
		expect(within(individual).queryByRole("button", { name: "Tabela" })).toBeNull();
		expect(
			within(screen.getByRole("group", { name: "Coletivas ofensivas" })).getByRole("button", {
				name: "Tabela",
			}),
		).toBeTruthy();
		expect(screen.queryByRole("group", { name: "Coletivas complexas" })).toBeNull();

		await userEvent.click(within(individual).getByRole("button", { name: "Passe" }));
		expect(onChange.mock.calls[0]?.[0]).toMatchObject({ actions: ["A2", "A1"] });
	});

	it("offers no complex collective ações", () => {
		show();
		expect(screen.queryByRole("button", { name: "Sistemas de jogo" })).toBeNull();
		expect(screen.queryByRole("group", { name: "Coletivas complexas" })).toBeNull();
	});

	it("offers a field players' exercise no goalkeeper ações", () => {
		show();
		expect(screen.queryByRole("button", { name: "Defesas" })).toBeNull();
		expect(screen.queryByRole("group", { name: "Guarda-redes" })).toBeNull();
	});

	it("offers a goalkeeper's exercise only the goalkeeper ações, and no princípios", () => {
		show({ ...NO_DETAILS, goalkeeper: true });
		expect(
			within(screen.getByRole("group", { name: "Guarda-redes" })).getByRole("button", {
				name: "Defesas",
			}),
		).toBeTruthy();
		expect(screen.queryByRole("button", { name: "Passe" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Contenção" })).toBeNull();
		expect(screen.queryByText("Princípios")).toBeNull();
	});

	it("offers the fundamentos of the chosen princípios", () => {
		show({ ...NO_DETAILS, principles: ["O1"] });
		expect(screen.getByRole("button", { name: "Criar linhas de passe" })).toBeTruthy();
		expect(screen.queryByRole("button", { name: "Superioridade numérica" })).toBeNull();
	});

	it("takes more than two princípios, keeping the fundamentos that still apply", async () => {
		const onChange = show({
			...NO_DETAILS,
			principles: ["O1", "O2"],
			fundamentos: ["F1", "F2"],
		});
		await userEvent.click(screen.getByRole("button", { name: "Mobilidade" }));
		await waitFor(() => expect(onChange).toHaveBeenCalled());
		expect(onChange.mock.calls[0]?.[0]).toMatchObject({
			principles: ["O1", "O2", "O3"],
			fundamentos: ["F1", "F2"],
		});
	});
});
