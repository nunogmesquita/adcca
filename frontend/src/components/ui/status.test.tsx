import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StatusBadge } from "./StatusBadge";
import {
	campStatus,
	emdStatusLabel,
	isUnpaidInvoice,
	STATUS_TONES,
	type StatusKind,
	statusLabel,
	statusTone,
} from "./status";

afterEach(() => {
	cleanup();
});

describe("status map", () => {
	it("has a real label for every status it colours", () => {
		for (const kind of Object.keys(STATUS_TONES) as StatusKind[]) {
			for (const status of Object.keys(STATUS_TONES[kind])) {
				const label = statusLabel(kind, status);
				expect(label, `${kind}.${status}`).not.toBe(status);
				expect(label, `${kind}.${status}`).not.toContain("status.");
			}
		}
	});

	it("reads the same in every portal: cancelled is closed, a missing EMD needs action", () => {
		expect(statusTone("enrollment", "CANCELLED")).toBe("neutral");
		expect(statusTone("equipmentOrder", "CANCELLED")).toBe("neutral");
		expect(statusTone("camp", "CANCELLED")).toBe("neutral");
		expect(statusTone("emd", "MISSING")).toBe("danger");
		expect(statusTone("invoice", "OVERDUE")).toBe("danger");
	});

	it("shows an unknown status as itself, in neutral", () => {
		expect(statusTone("invoice", "REFUNDED")).toBe("neutral");
		expect(statusLabel("invoice", "REFUNDED")).toBe("REFUNDED");
	});

	it("adds the date to the EMD label when there is one", () => {
		expect(emdStatusLabel("VALID", "12/03/2029")).toBe("Válido até 12/03/2029");
		expect(emdStatusLabel("EXPIRED", "01/09/2026")).toBe("Caducou a 01/09/2026");
		expect(emdStatusLabel("MISSING", null)).toBe("EMD em falta");
		expect(emdStatusLabel("VALID", null)).toBe("EMD válido");
	});
});

describe("campStatus", () => {
	it("shows a waiting sign-up as on the waitlist", () => {
		expect(campStatus({ status: "PENDING", waitlisted: true })).toBe("WAITLISTED");
		expect(statusLabel("camp", "WAITLISTED")).toBe("Lista de espera");
	});

	it("keeps a cancelled or ordinary sign-up's own status", () => {
		expect(campStatus({ status: "CANCELLED", waitlisted: true })).toBe("CANCELLED");
		expect(campStatus({ status: "INVOICED", waitlisted: false })).toBe("INVOICED");
	});
});

describe("isUnpaidInvoice", () => {
	it("counts sent and overdue invoices as still to pay, and nothing else", () => {
		expect(["SENT", "OVERDUE", "PAID", "DRAFT", "CANCELLED"].filter(isUnpaidInvoice)).toEqual([
			"SENT",
			"OVERDUE",
		]);
	});
});

describe("attendance status", () => {
	it("labels an injured athlete instead of showing the raw value", () => {
		expect(statusLabel("attendance", "INJURED")).toBe("Lesionado");
		expect(statusTone("attendance", "INJURED")).toBe("warning");
	});
});

describe("StatusBadge", () => {
	it("draws the label in the colour of its tone", () => {
		render(<StatusBadge kind="invoice" status="OVERDUE" />);

		expect(screen.getByText("Em atraso")).toHaveClass("bg-status-danger-bg");
	});

	it("keeps the status colour under a custom label", () => {
		render(<StatusBadge kind="emd" status="EXPIRING" label="Caduca a 30/11/2026" />);

		expect(screen.getByText("Caduca a 30/11/2026")).toHaveClass("bg-status-warning-bg");
	});
});
