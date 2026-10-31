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
});
