import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useBulkDelete } from "./useBulkDelete";

afterEach(cleanup);

function Harness({
	remove,
	refresh,
}: {
	remove: (id: string) => Promise<unknown>;
	refresh: () => void;
}) {
	const { onBulkDelete, resultDialog } = useBulkDelete({
		remove,
		labelOf: (id) => `Linha ${id}`,
		refresh,
	});
	return (
		<>
			<button type="button" onClick={() => onBulkDelete(new Set(["1", "2", "3"]))}>
				apagar
			</button>
			{resultDialog}
		</>
	);
}

describe("useBulkDelete", () => {
	it("deletes every selected row, refreshes and reports the failures", async () => {
		const remove = vi.fn(async (id: string) => {
			if (id === "2") throw new Error("tem inscrições");
		});
		const refresh = vi.fn();
		render(<Harness remove={remove} refresh={refresh} />);

		await userEvent.click(screen.getByText("apagar"));

		expect(remove).toHaveBeenCalledTimes(3);
		expect(refresh).toHaveBeenCalledTimes(1);
		expect(await screen.findByText(/2 eliminado\(s\), 1 não eliminado\(s\)/)).toBeInTheDocument();
		expect(screen.getByText("Linha 2")).toBeInTheDocument();
		expect(screen.getByText(/tem inscrições/)).toBeInTheDocument();
	});

	it("shows nothing when everything was deleted", async () => {
		render(<Harness remove={async () => {}} refresh={vi.fn()} />);

		await userEvent.click(screen.getByText("apagar"));

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});
});
