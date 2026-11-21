import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { ErrorToast, failedRequestMessage, reportRequestFailure } from "./ErrorToast";

function reject(reason: unknown) {
	const event = new Event("unhandledrejection") as PromiseRejectionEvent;
	Object.defineProperty(event, "reason", { value: reason });
	act(() => {
		window.dispatchEvent(event);
	});
}

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

describe("failedRequestMessage", () => {
	it("gives the server's reason", () => {
		expect(failedRequestMessage(new ApiError("Preço deve ser positivo", 400))).toBe(
			"Preço deve ser positivo",
		);
	});

	it("explains a dropped connection", () => {
		expect(failedRequestMessage(new TypeError("Failed to fetch"))).toMatch(/ligação/);
	});

	it("stays out of the way of an expired session and of code errors", () => {
		expect(failedRequestMessage(new ApiError("Sessão expirada", 401))).toBeNull();
		expect(failedRequestMessage(new TypeError("x is not a function"))).toBeNull();
		expect(failedRequestMessage(new Error("boom"))).toBeNull();
	});
});

describe("ErrorToast", () => {
	it("shows nothing until a request fails unhandled", () => {
		render(<ErrorToast />);
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("shows the failure and closes on request", () => {
		render(<ErrorToast />);
		reject(new ApiError("Fatura já paga", 409));
		expect(screen.getByRole("alert")).toHaveTextContent("Fatura já paga");

		fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("shows a failure a screen reports on purpose", () => {
		render(<ErrorToast />);
		act(() => reportRequestFailure(new ApiError("Sem ligação ao servidor", 503)));
		expect(screen.getByRole("alert")).toHaveTextContent("Sem ligação ao servidor");
	});

	it("replaces the previous failure", () => {
		render(<ErrorToast />);
		reject(new ApiError("Primeiro", 400));
		reject(new ApiError("Segundo", 400));
		expect(screen.getByRole("alert")).toHaveTextContent("Segundo");
		expect(screen.getAllByRole("alert")).toHaveLength(1);
	});

	it("hides by itself", () => {
		vi.useFakeTimers();
		render(<ErrorToast />);
		reject(new ApiError("Fatura já paga", 409));
		act(() => {
			vi.advanceTimersByTime(8000);
		});
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("ignores what is not a failed request", () => {
		render(<ErrorToast />);
		reject(new Error("boom"));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});
