import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { AdminDetailPage } from "./AdminDetailPage";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function renderPage(readOnly: boolean) {
	return render(
		<ReadOnlyProvider readOnly={readOnly}>
			<AdminDetailPage
				backLabel="Back"
				onBack={vi.fn()}
				title="Athlete"
				onEdit={vi.fn()}
				onDelete={vi.fn()}
				extraActions={<button type="button">Extra</button>}
			>
				<p>body</p>
			</AdminDetailPage>
		</ReadOnlyProvider>,
	);
}

describe("AdminDetailPage", () => {
	it("offers edit, delete and extra actions to admins", () => {
		renderPage(false);

		expect(screen.getByText(t("common.edit"))).toBeTruthy();
		expect(screen.getByText(t("common.delete"))).toBeTruthy();
		expect(screen.getByText("Extra")).toBeTruthy();
	});

	it("hides every action in the read-only coach panel", () => {
		renderPage(true);

		expect(screen.queryByText(t("common.edit"))).toBeNull();
		expect(screen.queryByText(t("common.delete"))).toBeNull();
		expect(screen.queryByText("Extra")).toBeNull();
		expect(screen.getByText("body")).toBeTruthy();
	});

	it("folds extra actions and delete into a menu next to edit below laptop width", async () => {
		// Given
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === "(max-width: 1023px)",
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		const user = userEvent.setup();
		const onDuplicate = vi.fn();
		render(
			<AdminDetailPage
				backLabel="Back"
				onBack={vi.fn()}
				title="Atividade"
				onEdit={vi.fn()}
				onDelete={vi.fn()}
				extraActions={<button type="button">Duplicar</button>}
				menuActions={[{ key: "dup", label: "Duplicar", onSelect: onDuplicate }]}
			>
				<p>body</p>
			</AdminDetailPage>,
		);
		expect(screen.queryByRole("button", { name: "Duplicar" })).toBeNull();
		expect(screen.getByRole("button", { name: t("common.edit") })).toBeInTheDocument();

		// When
		await user.click(screen.getByRole("button", { name: t("table.moreActions") }));
		await user.click(screen.getByRole("button", { name: "Duplicar" }));

		// Then
		expect(onDuplicate).toHaveBeenCalled();
	});
});
