import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testPlaybook } from "../testPlaybook";
import { ChapterOrganiser } from "./ChapterOrganiser";

afterEach(cleanup);

describe("ChapterOrganiser", () => {
	it("moves a chapter down and adds a new one at the end", async () => {
		const onChange = vi.fn();
		render(
			<ChapterOrganiser chapters={testPlaybook().chapters} onChange={onChange} onDone={() => {}} />,
		);
		await userEvent.click(screen.getByRole("button", { name: "Descer Identidade e estratégia" }));
		expect(onChange.mock.calls[0]?.[0].map((c: { id: string }) => c.id)).toEqual([
			"saida",
			"identidade",
		]);
		await userEvent.click(screen.getByRole("button", { name: "Novo capítulo" }));
		expect(onChange.mock.calls[1]?.[0]).toHaveLength(3);
		expect(
			screen
				.getByRole("button", { name: "Subir Identidade e estratégia" })
				.hasAttribute("disabled"),
		).toBe(true);
	});
});
