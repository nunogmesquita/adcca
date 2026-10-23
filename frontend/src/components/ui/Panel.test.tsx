import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { Panel } from "./Panel";

afterEach(() => cleanup());

function show(props: Partial<React.ComponentProps<typeof Panel>> = {}) {
	return render(
		<MemoryRouter>
			<Panel title="Hoje no clube" {...props}>
				<p>conteúdo</p>
			</Panel>
		</MemoryRouter>,
	);
}

describe("Panel", () => {
	it("is a titled region with its content and a link to the full page", () => {
		// When
		show({ action: { label: "Ver horário", to: "/admin/horarios" } });

		// Then
		const region = screen.getByRole("region", { name: "Hoje no clube" });
		expect(region).toHaveTextContent("conteúdo");
		expect(screen.getByRole("link", { name: "Ver horário" })).toHaveAttribute(
			"href",
			"/admin/horarios",
		);
	});

	it("keeps the content back while loading", () => {
		// When
		show({ status: "loading" });

		// Then
		expect(screen.getByRole("region")).toHaveAttribute("aria-busy", "true");
		expect(screen.queryByText("conteúdo")).not.toBeInTheDocument();
	});

	it("explains a failure and retries on request", async () => {
		// Given
		const user = userEvent.setup();
		const onRetry = vi.fn();
		show({ status: "error", onRetry });

		// When
		await user.click(screen.getByRole("button", { name: t("common.panel.retry") }));

		// Then
		expect(screen.getByText(t("common.panel.loadError"))).toBeInTheDocument();
		expect(onRetry).toHaveBeenCalled();
	});
});
