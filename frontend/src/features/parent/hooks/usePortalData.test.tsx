import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "@/api/http";
import { usePortalData } from "./usePortalData";

afterEach(cleanup);

function Probe({ code }: { code: string }) {
	usePortalData(() => Promise.reject(new ApiError("falhou", 403, code)), [code]);
	return <p>portal</p>;
}

function Where() {
	const { pathname, search } = useLocation();
	return <p data-testid="where">{pathname + search}</p>;
}

function renderProbe(code: string) {
	return render(
		<MemoryRouter initialEntries={["/encarregado"]}>
			<Routes>
				<Route path="/encarregado" element={<Probe code={code} />} />
				<Route path="/login" element={<Where />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("usePortalData", () => {
	it("sends an expired session back to the code screen", async () => {
		renderProbe("PORTAL_SESSION_EXPIRED");
		await waitFor(() =>
			expect(screen.getByTestId("where")).toHaveTextContent(
				"/login?perfil=encarregado&sessao=terminou",
			),
		);
	});

	it("tells an email with no enrolments apart from an expired session", async () => {
		renderProbe("NOT_A_PARENT");
		await waitFor(() =>
			expect(screen.getByTestId("where")).toHaveTextContent(
				"/login?perfil=encarregado&sessao=sem-inscricoes",
			),
		);
	});
});
