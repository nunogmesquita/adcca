import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BulkResult } from "@/api/bulkDelete";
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
	return <Buttons onBulkDelete={onBulkDelete} resultDialog={resultDialog} />;
}

function ManyHarness({
	removeMany,
	refresh,
}: {
	removeMany: (ids: string[]) => Promise<BulkResult>;
	refresh: () => void;
}) {
	const { onBulkDelete, resultDialog } = useBulkDelete({
		removeMany,
		labelOf: (id) => `Linha ${id}`,
		refresh,
	});
	return <Buttons onBulkDelete={onBulkDelete} resultDialog={resultDialog} />;
}

function Buttons({
	onBulkDelete,
	resultDialog,
}: {
	onBulkDelete: (ids: Set<string>) => Promise<void>;
	resultDialog: ReactNode;
}) {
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
		expect(await screen.findByText(/2 concluído\(s\), 1 com erro/)).toBeInTheDocument();
		expect(screen.getByText("Linha 2")).toBeInTheDocument();
		expect(screen.getByText(/tem inscrições/)).toBeInTheDocument();
	});

	it("shows nothing when everything was deleted", async () => {
		render(<Harness remove={async () => {}} refresh={vi.fn()} />);

		await userEvent.click(screen.getByText("apagar"));

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("deletes every selected row in one request and reports what it could not delete", async () => {
		const removeMany = vi.fn(async (ids: string[]) => ({
			succeeded: ids.filter((id) => id !== "3"),
			failed: [{ id: "3", message: "Já paga" }],
		}));
		const refresh = vi.fn();
		render(<ManyHarness removeMany={removeMany} refresh={refresh} />);

		await userEvent.click(screen.getByText("apagar"));

		expect(removeMany).toHaveBeenCalledWith(["1", "2", "3"]);
		expect(refresh).toHaveBeenCalledTimes(1);
		expect(await screen.findByText("Linha 3")).toBeInTheDocument();
		expect(screen.getByText(/Já paga/)).toBeInTheDocument();
	});
});
