import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { formatMonth } from "@/utils/dateUtils";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";

afterEach(() => {
	cleanup();
});

describe("InvoiceStatusBadge", () => {
	it("labels a known status", () => {
		render(<InvoiceStatusBadge status="PAID" />);

		expect(screen.getByText("Paga")).toBeInTheDocument();
	});

	it("shows an unknown status as it came", () => {
		render(<InvoiceStatusBadge status="SOMETHING" />);

		expect(screen.getByText("SOMETHING")).toBeInTheDocument();
	});
});

describe("formatReferenceMonth", () => {
	it("names the month in Portuguese", () => {
		expect(formatMonth("2026-11")).toBe("Nov 2026");
	});
});
