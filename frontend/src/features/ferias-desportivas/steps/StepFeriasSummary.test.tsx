import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { EMPTY_FERIAS_ANSWERS, type FeriasAnswers } from "../feriasAnswers";
import { StepFeriasSummary } from "./StepFeriasSummary";

const edition = {
	name: "Natal 2026",
	startDate: "2026-12-21",
	endDate: "2026-12-23",
	pricePerDayAthlete: 10,
	pricePerDayNonAthlete: 20,
	siblingDiscountPercent: 10,
	educatorDiscountPercent: 15,
	holidays: [],
	dailyPrograms: [],
} as unknown as FeriasDesportivasEdition;

const rita: FeriasAnswers = {
	...EMPTY_FERIAS_ANSWERS,
	childName: "Rita",
	childBirthDate: "2015-09-10",
	childNif: "123456789",
	educatorChild: false,
	parent: { name: "Ana", email: "ana@example.com", phone: "912345678" },
	selectedDays: ["2026-12-21", "2026-12-22"],
};

function Harness({
	initial = rita,
	onSubmit = () => {},
}: Readonly<{ initial?: FeriasAnswers; onSubmit?: () => void }>) {
	const [answers, setAnswers] = useState(initial);
	return (
		<StepFeriasSummary
			answers={answers}
			onChange={(change) => setAnswers((a) => ({ ...a, ...change }))}
			edition={edition}
			submitting={false}
			error={null}
			onBack={() => {}}
			onSubmit={onSubmit}
		/>
	);
}

afterEach(cleanup);

describe("StepFeriasSummary", () => {
	it("shows both health declarations and only submits once both are ticked", async () => {
		const onSubmit = vi.fn();
		render(<Harness onSubmit={onSubmit} />);

		const fit = screen.getByLabelText(/fisicamente apto/);
		const noContra = screen.getByLabelText(/não tem quaisquer contraindicações/);
		const submit = screen.getByRole("button", { name: "Confirmar inscrição" });

		await userEvent.click(submit);
		await userEvent.click(fit);
		await userEvent.click(submit);
		expect(onSubmit).not.toHaveBeenCalled();

		await userEvent.click(noContra);
		await userEvent.click(submit);
		expect(onSubmit).toHaveBeenCalledOnce();
	});

	it("takes the sibling discount off once the family says it has another child booked", async () => {
		render(<Harness />);
		const total = () => screen.getByText("Total a pagar").parentElement;
		expect(total()).toHaveTextContent("40,00");

		await userEvent.click(screen.getByLabelText(/Tenho outro filho inscrito/));

		expect(screen.getByText("Desconto de irmãos (10%)")).toBeInTheDocument();
		expect(total()).toHaveTextContent("36,00");
	});

	it("prices an athlete from their record, whatever was typed before", () => {
		render(
			<Harness
				initial={{ ...rita, isAdccaAthlete: true, athleteId: "a1", athleteEducatorChild: true }}
			/>,
		);

		expect(screen.queryByText("123456789")).toBeNull();
		expect(screen.queryByText(/ana@example.com/)).toBeNull();
		expect(screen.getByText("Desconto de filho de educador (15%)")).toBeInTheDocument();
		expect(screen.getByText("Total a pagar").parentElement).toHaveTextContent("17,00");
	});

	it("waits for a brother or sister added here to be complete", async () => {
		const onSubmit = vi.fn();
		render(
			<Harness
				initial={{ ...rita, healthFit: true, healthNoContraindication: true }}
				onSubmit={onSubmit}
			/>,
		);

		await userEvent.click(screen.getByRole("button", { name: /irmão ou irmã/ }));
		await userEvent.click(screen.getByRole("button", { name: "Confirmar inscrição" }));
		expect(onSubmit).not.toHaveBeenCalled();

		await userEvent.click(screen.getByRole("button", { name: "Retirar" }));
		await userEvent.click(screen.getByRole("button", { name: "Confirmar inscrição" }));
		expect(onSubmit).toHaveBeenCalledOnce();
	});
});
