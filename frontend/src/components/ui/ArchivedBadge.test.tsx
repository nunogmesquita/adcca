import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ArchivedBadge } from "./ArchivedBadge";

afterEach(cleanup);

describe("ArchivedBadge", () => {
	it("reads Arquivado", () => {
		render(<ArchivedBadge />);
		expect(screen.getByText("Arquivado")).toBeInTheDocument();
	});
});
