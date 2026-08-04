import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EnrollmentSuccess } from "./EnrollmentSuccess";

describe("EnrollmentSuccess", () => {
	afterEach(cleanup);

	it("renders title and email confirmation message", () => {
		render(<EnrollmentSuccess title="Inscrição submetida!" onConclude={vi.fn()} />);

		expect(screen.getByText("Inscrição submetida!")).toBeInTheDocument();
		expect(screen.getByText(/email de confirmação/i)).toBeInTheDocument();
	});

	it("renders subtitle when provided", () => {
		render(
			<EnrollmentSuccess
				title="Sucesso"
				subtitle="Obrigado pela inscrição."
				onConclude={vi.fn()}
			/>,
		);

		expect(screen.getByText("Obrigado pela inscrição.")).toBeInTheDocument();
	});

	it("does not render subtitle when not provided", () => {
		render(<EnrollmentSuccess title="Sucesso" onConclude={vi.fn()} />);

		expect(screen.queryByText("Obrigado pela inscrição.")).not.toBeInTheDocument();
	});

	it("renders children content", () => {
		render(
			<EnrollmentSuccess title="Sucesso" onConclude={vi.fn()}>
				<div data-testid="upload-section">Uploads here</div>
			</EnrollmentSuccess>,
		);

		expect(screen.getByTestId("upload-section")).toBeInTheDocument();
	});

	it("calls onConclude when button is clicked", async () => {
		const user = userEvent.setup();
		const onConclude = vi.fn();

		render(<EnrollmentSuccess title="Sucesso" onConclude={onConclude} />);

		await user.click(screen.getByText("Concluir"));
		expect(onConclude).toHaveBeenCalledOnce();
	});

	it("shows conclude button with correct label", () => {
		render(<EnrollmentSuccess title="Sucesso" onConclude={vi.fn()} />);

		expect(screen.getByRole("button", { name: "Concluir" })).toBeInTheDocument();
	});
});
