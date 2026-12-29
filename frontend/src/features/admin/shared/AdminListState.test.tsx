import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { t } from "@/i18n";
import { AdminListState } from "./AdminListState";

const ready = { noActiveSeason: false, loading: false, error: null, items: [{ id: "1" }] };

function state(list: Partial<Parameters<typeof AdminListState>[0]["list"]>, waiting = false) {
	return (
		<AdminListState
			list={{ ...ready, ...list }}
			emptyMessage="Sem atletas"
			waiting={waiting}
			above={<input aria-label="Procurar" />}
		>
			<p>linhas</p>
		</AdminListState>
	);
}

afterEach(cleanup);

describe("AdminListState", () => {
	it("shows the rows once there are some", () => {
		render(state({}));

		expect(screen.getByText("linhas")).toBeInTheDocument();
		expect(screen.queryByRole("status")).toBeNull();
	});

	it.each([
		["there is no active season", { noActiveSeason: true }, t("admin.shared.noActiveSeason")],
		["the rows could not be fetched", { error: "Sem ligação" }, "Sem ligação"],
		["there are no rows", { items: [] }, "Sem atletas"],
	])("says why there is no list when %s", (_, list, message) => {
		render(state(list), { wrapper: MemoryRouter });

		expect(screen.getByText(message)).toBeInTheDocument();
		expect(screen.queryByText("linhas")).toBeNull();
	});

	it("waits for the rows, and for what else the page needs", () => {
		const { rerender } = render(state({ loading: true, items: [] }));
		expect(screen.getByRole("status")).toBeInTheDocument();
		expect(screen.queryByText("Sem atletas")).toBeNull();

		rerender(state({}, true));
		expect(screen.getByRole("status")).toBeInTheDocument();
		expect(screen.queryByText("linhas")).toBeNull();
	});

	it("keeps what is typed above the rows while they load again", async () => {
		const { rerender } = render(state({}));
		await userEvent.type(screen.getByLabelText("Procurar"), "vicente");

		rerender(state({ loading: true }));
		rerender(state({}));

		expect(screen.getByLabelText("Procurar")).toHaveValue("vicente");
		expect(screen.getByLabelText("Procurar")).toHaveFocus();
	});
});
