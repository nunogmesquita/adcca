import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StagedFileField } from "./StagedFileField";

afterEach(() => {
	cleanup();
});

const pdf = new File(["x"], "cc.pdf", { type: "application/pdf" });

describe("StagedFileField", () => {
	it("hands over a picked file", async () => {
		const onPick = vi.fn();
		render(<StagedFileField label="CC" file={undefined} onPick={onPick} onRemove={vi.fn()} />);

		await userEvent.upload(screen.getByLabelText("CC"), pdf);

		expect(onPick).toHaveBeenCalledWith(pdf);
	});

	it("shows the held file and lets it be removed", async () => {
		const onRemove = vi.fn();
		render(<StagedFileField label="CC" file={pdf} onPick={vi.fn()} onRemove={onRemove} />);

		expect(screen.getByText("cc.pdf")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(onRemove).toHaveBeenCalled();
	});

	it("follows a stricter check when given one", () => {
		const onPick = vi.fn();
		render(
			<StagedFileField
				label="CC"
				file={undefined}
				accept=".pdf"
				problemOf={() => "Só PDF"}
				onPick={onPick}
				onRemove={vi.fn()}
			/>,
		);

		fireEvent.change(screen.getByLabelText("CC"), { target: { files: [pdf] } });

		expect(onPick).not.toHaveBeenCalled();
		expect(screen.getByText("Só PDF")).toBeInTheDocument();
		expect(screen.getByLabelText("CC")).toHaveAttribute("accept", ".pdf");
	});

	it("refuses a file of the wrong type and says why", () => {
		const onPick = vi.fn();
		render(<StagedFileField label="CC" file={undefined} onPick={onPick} onRemove={vi.fn()} />);

		fireEvent.change(screen.getByLabelText("CC"), {
			target: { files: [new File(["x"], "a.exe", { type: "application/x-msdownload" })] },
		});

		expect(onPick).not.toHaveBeenCalled();
		expect(screen.getByText(/./, { selector: "p.text-status-danger-text" })).toBeInTheDocument();
	});

	it("opens and downloads the held file, and replaces it with another", async () => {
		// jsdom has no object URLs; give it some for this test only.
		const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
		URL.createObjectURL = vi.fn(() => "blob:cc");
		URL.revokeObjectURL = vi.fn();
		const onPick = vi.fn();
		render(<StagedFileField label="CC" file={pdf} onPick={onPick} onRemove={vi.fn()} />);

		expect(screen.getByRole("link", { name: "cc.pdf" })).toHaveAttribute("href", "blob:cc");
		expect(screen.getByRole("link", { name: "Descarregar" })).toHaveAttribute("download", "cc.pdf");

		const other = new File(["y"], "novo.pdf", { type: "application/pdf" });
		await userEvent.click(screen.getByRole("button", { name: "Substituir" }));
		await userEvent.upload(screen.getByLabelText("CC"), other);

		expect(onPick).toHaveBeenCalledWith(other);
		URL.createObjectURL = original.create;
		URL.revokeObjectURL = original.revoke;
	});
});
