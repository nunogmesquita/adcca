import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parentCancelEnrollment } from "@/api/client";
import { CancelEnrollmentDialog } from "./CancelEnrollmentDialog";

vi.mock("@/api/client", () => ({ parentCancelEnrollment: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/api/parentVerification", () => ({ getParentVerificationToken: () => "tok" }));

afterEach(cleanup);

describe("CancelEnrollmentDialog", () => {
	it("cancels one of several activities with a plain confirm", async () => {
		const onCancelled = vi.fn();
		render(
			<CancelEnrollmentDialog
				enrollmentId="e1"
				activity="Xadrez"
				childName="Inês Ferreira"
				isLast={false}
				onClose={vi.fn()}
				onCancelled={onCancelled}
			/>,
		);

		expect(screen.getByText(/A secretaria vai acertar a faturação/)).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Cancelar atividade" }));

		await waitFor(() => expect(onCancelled).toHaveBeenCalled());
		expect(parentCancelEnrollment).toHaveBeenCalledWith("e1", "tok");
	});

	it("asks for the child's name before cancelling the last activity", () => {
		render(
			<CancelEnrollmentDialog
				enrollmentId="e1"
				activity="Futsal Sub-11"
				childName="Tomás Ferreira"
				isLast
				onClose={vi.fn()}
				onCancelled={vi.fn()}
			/>,
		);

		expect(screen.getByText("É a única atividade de Tomás.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Cancelar atividade" })).toBeDisabled();
	});
});
