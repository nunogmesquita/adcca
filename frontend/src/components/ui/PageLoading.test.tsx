import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PageLoading } from "./PageLoading";

afterEach(cleanup);

describe("PageLoading", () => {
	it("says it is loading, as a status, over the page background", () => {
		render(<PageLoading />);
		expect(screen.getByRole("status")).toHaveTextContent("A carregar");
	});
});
