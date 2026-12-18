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
				onDelete={vi.fn()}
				extraActions={<button type="button">Extra</button>}
				readOnlyActions={<button type="button">Look</button>}
			>
				<p>body</p>
			</AdminDetailPage>
		</ReadOnlyProvider>,
	);
}

describe("AdminDetailPage", () => {
	it("offers delete and extra actions to admins, and no page-wide edit", () => {
		renderPage(false);
		expect(screen.queryByRole("button", { name: "Look" })).toBeNull();

		expect(screen.queryByText(t("common.edit"))).toBeNull();
		expect(screen.getByText(t("common.delete"))).toBeTruthy();
		expect(screen.getByText("Extra")).toBeTruthy();
	});

	it("hides every action in the read-only coach panel but the ones made for it", () => {
		renderPage(true);

		expect(screen.queryByText(t("common.delete"))).toBeNull();
		expect(screen.queryByText("Extra")).toBeNull();
		expect(screen.getByRole("button", { name: "Look" })).toBeTruthy();
		expect(screen.getByText("body")).toBeTruthy();
	});

	it("folds extra actions and delete into one menu below laptop width", async () => {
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
				onDelete={vi.fn()}
				extraActions={<button type="button">Duplicar</button>}
				menuActions={[{ key: "dup", label: "Duplicar", onSelect: onDuplicate }]}
			>
				<p>body</p>
			</AdminDetailPage>,
		);
		expect(screen.queryByRole("button", { name: "Duplicar" })).toBeNull();

		// When
		await user.click(screen.getByRole("button", { name: t("table.moreActions") }));
		await user.click(screen.getByRole("button", { name: "Duplicar" }));

		// Then
		expect(onDuplicate).toHaveBeenCalled();
	});

	it("folds the buttons into one menu on a wide screen when they would not fit on one line", () => {
		// Given: a 600px row, and buttons 900px wide
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);

		// When
		render(
			<AdminDetailPage
				backLabel="Back"
				onBack={vi.fn()}
				title="Atleta"
				onDelete={vi.fn()}
				extraActions={<button type="button">Inscrever</button>}
				menuActions={[{ key: "enroll", label: "Inscrever", onSelect: vi.fn() }]}
			>
				<p>body</p>
			</AdminDetailPage>,
		);

		// Then: only the menu button; the full buttons live in the unseen measuring copy
		expect(screen.getByRole("button", { name: t("table.moreActions") })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Inscrever" })).toBeNull();
		vi.restoreAllMocks();
	});
});
