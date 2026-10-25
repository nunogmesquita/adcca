import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BulkDeleteDialog } from "./BulkDeleteDialog";

afterEach(cleanup);

describe("BulkDeleteDialog", () => {
	it("warns that a deletion can't be undone", () => {
		render(
			<BulkDeleteDialog count={2} entityLabel="notícias" onConfirm={vi.fn()} onCancel={vi.fn()} />,
		);

		expect(screen.getByText(/não pode ser desfeita/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Eliminar" })).toBeInTheDocument();
	});

	it("explains an archive instead, which can be undone", () => {
		render(
			<BulkDeleteDialog
				count={2}
				entityLabel="atletas"
				kind="archive"
				onConfirm={vi.fn()}
				onCancel={vi.fn()}
			/>,
		);

		expect(screen.getByText("Arquivar atletas")).toBeInTheDocument();
		expect(screen.getByText(/Pode repor mais tarde/)).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Arquivar" })).toBeInTheDocument();
	});
});
