import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmVerificationCode, fetchMyAthletes, requestVerificationCode } from "@/api/client";
import { VerifyEmailDialog } from "./VerifyEmailDialog";

vi.mock("@/api/client", () => ({
	requestVerificationCode: vi.fn(),
	confirmVerificationCode: vi.fn(),
	fetchMyAthletes: vi.fn(),
}));

vi.mock("@/api/parentVerification", () => ({
	setParentVerificationToken: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("VerifyEmailDialog", () => {
	it("verifies the form's email and reports success", async () => {
		vi.mocked(requestVerificationCode).mockResolvedValue(undefined);
		vi.mocked(confirmVerificationCode).mockResolvedValue({ token: "tok", expiresInMinutes: 20 });
		const onVerified = vi.fn();
		const user = userEvent.setup();
		render(
			<VerifyEmailDialog open email="maria@test.com" onVerified={onVerified} onClose={vi.fn()} />,
		);

		const dialog = screen.getByRole("dialog", { name: "Confirme o seu email" });
		expect(dialog).toBeInTheDocument();
		expect(screen.getByLabelText("Email")).toHaveValue("maria@test.com");
		await user.click(screen.getByText("Enviar código"));
		await user.type(await screen.findByLabelText("Código de verificação"), "123456");
		await user.click(screen.getByText("Confirmar"));

		await waitFor(() => expect(onVerified).toHaveBeenCalledOnce());
		expect(requestVerificationCode).toHaveBeenCalledWith("maria@test.com");
		expect(fetchMyAthletes).not.toHaveBeenCalled();
	});

	it("renders nothing while closed", () => {
		render(
			<VerifyEmailDialog
				open={false}
				email="maria@test.com"
				onVerified={vi.fn()}
				onClose={vi.fn()}
			/>,
		);

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
