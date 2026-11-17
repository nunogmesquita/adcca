import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AthleteMatchResponse } from "@/api/client";
import { DuplicateMatchDialog } from "./DuplicateMatchDialog";

afterEach(() => cleanup());

const confident = (over: Partial<AthleteMatchResponse> = {}): AthleteMatchResponse => ({
	tier: "CONFIDENT",
	hasPriorEnrollment: true,
	alreadyEnrolledThisSeason: false,
	...over,
});

describe("DuplicateMatchDialog", () => {
	it("renders nothing when no match", () => {
		const { container } = render(
			<DuplicateMatchDialog match={null} onContinue={vi.fn()} onDismiss={vi.fn()} />,
		);
		expect(container).toBeEmptyDOMElement();
	});

	it("offers to continue with existing record and fires onContinue", async () => {
		const onContinue = vi.fn();
		const match = confident();
		render(<DuplicateMatchDialog match={match} onContinue={onContinue} onDismiss={vi.fn()} />);

		await userEvent.click(screen.getByText("Continuar com o registo existente"));

		expect(onContinue).toHaveBeenCalledWith(match);
	});

	it("dismiss fires onDismiss", async () => {
		const onDismiss = vi.fn();
		render(<DuplicateMatchDialog match={confident()} onContinue={vi.fn()} onDismiss={onDismiss} />);

		await userEvent.click(screen.getByText("Não, é outro/a atleta"));

		expect(onDismiss).toHaveBeenCalled();
	});

	it("already enrolled this season shows no continue button", () => {
		render(
			<DuplicateMatchDialog
				match={confident({ alreadyEnrolledThisSeason: true })}
				onContinue={vi.fn()}
				onDismiss={vi.fn()}
			/>,
		);

		expect(screen.queryByText("Continuar com o registo existente")).not.toBeInTheDocument();
	});

	it("agrees with the child's gender, and stays neutral before one is chosen", () => {
		const { rerender } = render(
			<DuplicateMatchDialog
				match={confident()}
				gender="F"
				onContinue={vi.fn()}
				onDismiss={vi.fn()}
			/>,
		);
		expect(screen.getByRole("dialog", { name: "Atleta já registada" })).toBeInTheDocument();
		expect(screen.getByText(/Encontrámos uma atleta/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Não, é outra atleta" })).toBeInTheDocument();

		rerender(
			<DuplicateMatchDialog
				match={confident()}
				gender="M"
				onContinue={vi.fn()}
				onDismiss={vi.fn()}
			/>,
		);
		expect(screen.getByRole("button", { name: "Não, é outro atleta" })).toBeInTheDocument();
	});

	it("gives both choices the same size", () => {
		render(<DuplicateMatchDialog match={confident()} onContinue={vi.fn()} onDismiss={vi.fn()} />);
		const footer = screen.getByRole("button", { name: "Não, é outro/a atleta" }).parentElement;
		expect(footer).toHaveClass("sm:grid-cols-2");
	});
});
