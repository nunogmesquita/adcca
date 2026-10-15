import { cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ProgramOverview } from "./ProgramOverview";
import { useEditionsOpen } from "./useEditionsOpen";

afterEach(() => {
	cleanup();
});

describe("ProgramOverview", () => {
	it("shows the description, the closing line and what is included", () => {
		render(
			<ProgramOverview
				paragraphs={["Primeiro parágrafo.", "Segundo parágrafo."]}
				outro="Fala connosco!"
				highlights={{ title: "O que oferecemos", items: ["Balneários", "Campo de futsal"] }}
			/>,
		);

		expect(screen.getByText("Primeiro parágrafo.")).toBeInTheDocument();
		expect(screen.getByText("Fala connosco!")).toBeInTheDocument();
		expect(screen.getByRole("complementary")).toHaveTextContent("O que oferecemos");
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
	});
});

const fetchSome = () => Promise.resolve([{ id: 1 }]);
const fetchNone = () => Promise.resolve([]);
const fetchFails = () => Promise.reject(new Error("offline"));

describe("useEditionsOpen", () => {
	it("is null while loading, then reflects whether any edition is open", async () => {
		const { result } = renderHook(() => useEditionsOpen(fetchSome));
		expect(result.current).toBeNull();
		await waitFor(() => expect(result.current).toBe(true));
	});

	it("is false when there are no open editions or the request fails", async () => {
		const none = renderHook(() => useEditionsOpen(fetchNone));
		await waitFor(() => expect(none.result.current).toBe(false));

		const failed = renderHook(() => useEditionsOpen(fetchFails));
		await waitFor(() => expect(failed.result.current).toBe(false));
	});
});
