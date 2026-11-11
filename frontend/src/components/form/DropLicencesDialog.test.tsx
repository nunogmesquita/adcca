import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DropLicencesDialog } from "./DropLicencesDialog";

afterEach(cleanup);

describe("DropLicencesDialog", () => {
	it("explains that the licence data and documents will be deleted, and confirms or cancels", async () => {
		const onConfirm = vi.fn();
		const onCancel = vi.fn();
		render(<DropLicencesDialog open onConfirm={onConfirm} onCancel={onCancel} />);

		expect(screen.getByText(/documentos TPTD e UEFA/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover Futsal" }));
		expect(onConfirm).toHaveBeenCalledTimes(1);
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onCancel).toHaveBeenCalledTimes(1);
	});

	it("renders nothing when closed", () => {
		render(<DropLicencesDialog open={false} onConfirm={() => {}} onCancel={() => {}} />);
		expect(screen.queryByText(/documentos TPTD e UEFA/)).toBeNull();
	});
});
