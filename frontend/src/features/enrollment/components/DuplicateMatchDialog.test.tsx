import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AthleteMatchResponse } from "@/api/client";
import { DuplicateMatchDialog } from "./DuplicateMatchDialog";

afterEach(() => cleanup());

const confident = (over: Partial<AthleteMatchResponse> = {}): AthleteMatchResponse => ({
	tier: "CONFIDENT",
	athleteId: "abc-123",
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
});
