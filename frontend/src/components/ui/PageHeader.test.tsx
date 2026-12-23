import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { PageHeader } from "./PageHeader";

afterEach(() => vi.unstubAllGlobals());

/** Full actions that count how often they mount. */
let mounts = 0;
function Counted() {
	useEffect(() => {
		mounts += 1;
	}, []);
	return <button type="button">Outras atividades</button>;
}

describe("PageHeader", () => {
	it("swaps in the crowded actions when the full ones do not fit beside the title", () => {
		// Given: a header 300px wide, and actions 500px wide
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(500);

		// When
		render(
			<PageHeader
				title="Encarregados de educação"
				actions={<button type="button">Outras atividades</button>}
				crowdedActions={<button type="button">Mais ações</button>}
			/>,
		);

		// Then
		expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Outras atividades" })).not.toBeInTheDocument();
		vi.restoreAllMocks();
	});

	it("keeps no hidden copy of the folded actions, so they mount once", () => {
		// Given: actions that count their mounts, too wide for the header
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(500);
		mounts = 0;

		// When
		const { container } = render(
			<PageHeader
				title="Encarregados de educação"
				actions={<Counted />}
				crowdedActions={<button type="button">Mais ações</button>}
			/>,
		);

		// Then: mounted for the first measure only, and gone from the page once folded
		expect(mounts).toBe(1);
		expect(container.textContent).not.toContain("Outras atividades");
		vi.restoreAllMocks();
	});

	it("unfolds when the header widens enough for the width the full actions had", () => {
		// Given: a header that starts too narrow, with resizes we can fire
		const resized: (() => void)[] = [];
		vi.stubGlobal(
			"ResizeObserver",
			class {
				constructor(callback: () => void) {
					resized.push(callback);
				}
				observe() {}
				disconnect() {}
			},
		);
		let width = 300;
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(500);
		render(
			<PageHeader
				title="Encarregados de educação"
				actions={<button type="button">Outras atividades</button>}
				crowdedActions={<button type="button">Mais ações</button>}
			/>,
		);
		expect(screen.getByRole("button", { name: "Mais ações" })).toBeInTheDocument();

		// When
		width = 1200;
		act(() => resized.at(-1)?.());

		// Then
		expect(screen.getByRole("button", { name: "Outras atividades" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Mais ações" })).not.toBeInTheDocument();
		vi.restoreAllMocks();
	});

	it("keeps the full actions when they fit beside the title", () => {
		// Given
		vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1200);
		vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(500);

		// When
		render(
			<PageHeader
				title="Atletas"
				subtitle="Lista"
				actions={<button type="button">Outras atividades</button>}
				crowdedActions={<button type="button">Mais ações</button>}
			/>,
		);

		// Then
		expect(screen.getByRole("button", { name: "Outras atividades" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Mais ações" })).not.toBeInTheDocument();
		vi.restoreAllMocks();
	});

	it("shows the title as the page heading, with subtitle, aside and actions", () => {
		// When
		render(
			<PageHeader
				title="Atletas"
				subtitle="Lista de todos os atletas"
				titleAside={<span>2026/2027</span>}
				actions={<button type="button">Novo atleta</button>}
			/>,
		);

		// Then
		expect(screen.getByRole("heading", { level: 1, name: "Atletas" })).toBeInTheDocument();
		expect(screen.getByText("Lista de todos os atletas")).toBeInTheDocument();
		expect(screen.getByText("2026/2027")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Novo atleta" })).toBeInTheDocument();
	});

	it("leaves out the actions row when there are none", () => {
		// When
		const { container } = render(<PageHeader title="Dashboard" />);

		// Then: only the title block
		expect(container.querySelector("header")?.children).toHaveLength(1);
	});

	it("centres the actions on a lone title, and puts them on the subtitle's line otherwise", () => {
		const action = <button type="button">Imprimir</button>;
		const { container, rerender, unmount } = render(
			<PageHeader title="Painel financeiro" actions={action} />,
		);
		expect(container.querySelector("header")).toHaveClass("items-center");

		rerender(<PageHeader title="Atletas" subtitle="Lista" actions={action} />);
		expect(container.querySelector("header")).toHaveClass("items-end");
		unmount();
	});

	it("folds the actions into a menu below laptop width", () => {
		// Given
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === "(max-width: 1023px)",
			addEventListener: () => {},
			removeEventListener: () => {},
		}));

		// When
		render(
			<PageHeader
				title="Financeiro"
				actions={<button type="button">Imprimir</button>}
				menuActions={[{ key: "print", label: "Imprimir", onSelect: vi.fn() }]}
			/>,
		);

		// Then
		expect(screen.getByRole("button", { name: t("table.moreActions") })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Imprimir" })).toBeNull();
	});

	it("wraps a long compact title instead of cutting it with an ellipsis", () => {
		render(
			<PageHeader
				compact
				title="Encarregados de Educação"
				actions={<button type="button">+</button>}
			/>,
		);
		const heading = screen.getByRole("heading", { level: 1, name: "Encarregados de Educação" });
		expect(heading).not.toHaveClass("truncate");
		expect(heading).toHaveClass("break-words");
	});

	it("keeps the create button beside the title on a phone, apart from the other actions", () => {
		// Given: a phone
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query.includes("max-width"),
			addEventListener: () => {},
			removeEventListener: () => {},
		}));

		// When
		render(
			<PageHeader
				title="Jogadas"
				actions={<button type="button">Biblioteca</button>}
				create={<button type="button">Nova jogada</button>}
			/>,
		);

		// Then
		const title = screen.getByRole("heading", { name: "Jogadas" });
		expect(title.parentElement).toContainElement(
			screen.getByRole("button", { name: "Nova jogada" }),
		);
		expect(title.parentElement).not.toContainElement(
			screen.getByRole("button", { name: "Biblioteca" }),
		);
	});
});
