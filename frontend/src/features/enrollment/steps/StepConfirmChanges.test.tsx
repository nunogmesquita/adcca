import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ActivityGroupResponse } from "@/api/client";
import { StepConfirmChanges } from "./StepConfirmChanges";

afterEach(cleanup);

const volei: ActivityGroupResponse = {
	sport: "Voleibol",
	level: "INFANTIS",
	program: "Hoopi",
	price: 25,
	location: "Pavilhão",
	birthYears: [2016],
	schoolYears: [],
	scheduleOptions: [],
	note: null,
};

function show(over: Partial<React.ComponentProps<typeof StepConfirmChanges>> = {}) {
	const props = {
		athlete: { name: "João Silva", gender: "M" },
		activities: [volei],
		selections: [{ sport: "Voleibol", level: "INFANTIS" }],
		removals: [],
		willArchive: false,
		preview: null,
		submitting: false,
		error: null,
		onBack: vi.fn(),
		onConfirm: vi.fn(),
		...over,
	};
	render(<StepConfirmChanges {...props} />);
	return props;
}

describe("StepConfirmChanges", () => {
	it("shows what is added with its place and price, and nothing about removals", async () => {
		const { onConfirm } = show();

		expect(screen.getByText("Atividades a adicionar")).toBeInTheDocument();
		expect(screen.getByText("Projeto Hoopi - Voleibol")).toBeInTheDocument();
		expect(screen.getByText(/Pavilhão · 25/)).toBeInTheDocument();
		expect(screen.queryByText("Atividades a remover")).toBeNull();
		expect(screen.queryByText(/notas de pagamento já emitidas/)).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
		expect(onConfirm).toHaveBeenCalledOnce();
	});

	it("warns that an athlete left without activities is archived", () => {
		show({ selections: [], removals: [{ sport: "Futsal", level: "PETIZES" }], willArchive: true });

		expect(screen.getByRole("status")).toHaveTextContent("João Silva");
		expect(screen.getByText(/notas de pagamento já emitidas/)).toBeInTheDocument();
	});

	it("waits while it is being sent, and says why it failed", () => {
		show({ submitting: true, error: "Atividade lotada" });

		expect(screen.getByRole("alert")).toHaveTextContent("Atividade lotada");
		expect(screen.getByRole("button", { name: "A submeter..." })).toBeDisabled();
		expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled();
	});
});
