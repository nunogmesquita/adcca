import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { getParentVerificationToken } from "@/api/parentVerification";
import { OwnAthletePage } from "./OwnAthletePage";

vi.mock("@/api/parentVerification", () => ({ getParentVerificationToken: vi.fn() }));
vi.mock("@/hooks/useActiveSeason", () => ({ useActiveSeason: () => ({ season: "2026/2027" }) }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function open(load: (id: string, token: string) => Promise<string>, search = "") {
	render(
		<MemoryRouter initialEntries={[`/inscricoes/renovacao/a1${search}`]}>
			<Routes>
				<Route
					path="/inscricoes/renovacao/:id"
					element={
						<OwnAthletePage searchPath="/inscricoes/renovacao" load={load}>
							{(name) => <p>Ficha de {name}</p>}
						</OwnAthletePage>
					}
				/>
				<Route path="/inscricoes/renovacao" element={<p>Escolher atleta</p>} />
				<Route path="/login" element={<p>Entrar</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("OwnAthletePage", () => {
	it("shows the athlete to their verified parent", async () => {
		vi.mocked(getParentVerificationToken).mockReturnValue("token");
		const load = vi.fn().mockResolvedValue("João");
		open(load);

		expect(screen.getByText("A carregar dados do atleta...")).toBeInTheDocument();
		expect(await screen.findByText("Ficha de João")).toBeInTheDocument();
		expect(load).toHaveBeenCalledExactlyOnceWith("a1", "token");
	});

	it.each([
		["", "Escolher atleta"],
		["?origem=portal", "Entrar"],
	])(
		"asks nothing without a live verification and has the parent verify (%s)",
		async (search, page) => {
			vi.mocked(getParentVerificationToken).mockReturnValue(undefined);
			const load = vi.fn();
			open(load, search);

			expect(await screen.findByText(page)).toBeInTheDocument();
			expect(load).not.toHaveBeenCalled();
		},
	);

	it("says why the athlete could not be shown, with a way back to the search", async () => {
		vi.mocked(getParentVerificationToken).mockReturnValue("token");
		open(
			vi.fn().mockRejectedValue(new ApiError("Atleta não encontrado", 404)),
			"?modalidade=Futsal&escalao=PETIZES",
		);

		expect(await screen.findByRole("alert")).toHaveTextContent("Atleta não encontrado");
		expect(screen.getByRole("link", { name: "Voltar" })).toHaveAttribute(
			"href",
			"/inscricoes/renovacao?modalidade=Futsal&escalao=PETIZES",
		);
	});
});
