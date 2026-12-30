// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import type { ClientErrorReport } from "@/api/clientErrors";
import { ApiError } from "@/api/http";
import { createClientErrorReporter, installGlobalErrorReporting, routeOf } from "./clientErrors";

function setup(options: { maxReports?: number; path?: string } = {}) {
	const send = vi.fn<(report: ClientErrorReport) => Promise<void>>().mockResolvedValue();
	const reporter = createClientErrorReporter({
		send,
		currentPath: () => options.path ?? "/inscricoes",
		maxReports: options.maxReports,
	});
	return { send, reporter };
}

describe("routeOf", () => {
	it("replaces ids so reports group by page and carry no identifiers", () => {
		expect(routeOf("/admin/atletas/3f2504e0-4f89-41d3-9a0c-0305e82c3301/editar")).toBe(
			"/admin/atletas/:id/editar",
		);
		expect(routeOf("/horarios")).toBe("/horarios");
	});
});

describe("createClientErrorReporter", () => {
	it("sends message, stack, route and source", () => {
		const { send, reporter } = setup({
			path: "/admin/atletas/3f2504e0-4f89-41d3-9a0c-0305e82c3301",
		});
		const error = new TypeError("x is undefined");

		reporter.report(error, "boundary");

		expect(send).toHaveBeenCalledWith({
			message: "x is undefined",
			stack: error.stack,
			path: "/admin/atletas/:id",
			source: "boundary",
		});
	});

	it("reports a thrown string and a non-Error rejection reason", () => {
		const { send, reporter } = setup();

		reporter.report("something broke", "window");
		reporter.report({ code: 1 }, "promise");

		expect(send).toHaveBeenCalledTimes(1);
		expect(send.mock.calls[0]![0].message).toBe("something broke");
	});

	it("truncates a huge message and stack to what the server accepts", () => {
		const { send, reporter } = setup();
		const error = new Error("m".repeat(2000));
		error.stack = "s".repeat(9000);

		reporter.report(error, "window");

		const report = send.mock.calls[0]![0];
		expect(report.message).toHaveLength(500);
		expect(report.stack).toHaveLength(4000);
	});

	it("sends the same error once per page load", () => {
		const { send, reporter } = setup();
		const error = new Error("boom");

		reporter.report(error, "boundary");
		reporter.report(error, "boundary");
		reporter.report(new Error("boom"), "window");

		expect(send).toHaveBeenCalledTimes(2); // same text from another source is a new signature
	});

	it("stops after the per-page-load cap", () => {
		const { send, reporter } = setup({ maxReports: 3 });

		for (let i = 0; i < 10; i++) reporter.report(new Error(`error ${i}`), "window");

		expect(send).toHaveBeenCalledTimes(3);
	});

	it.each([
		["a dropped connection", new TypeError("Failed to fetch")],
		["Safari's dropped connection", new TypeError("Load failed")],
		["a cross-origin script error", "Script error."],
		[
			"ResizeObserver's loop notice",
			"ResizeObserver loop completed with undelivered notifications.",
		],
		["a cancelled request", new DOMException("The operation was aborted.", "AbortError")],
		["a failed API call, which the backend already logged", new ApiError("Erro", 500)],
		["undefined", undefined],
	])("ignores %s", (_label, error) => {
		const { send, reporter } = setup();

		reporter.report(error, "window");

		expect(send).not.toHaveBeenCalled();
	});

	it("falls back to the error's name when its message is empty", () => {
		const { send, reporter } = setup();

		reporter.report(new RangeError(""), "window");

		expect(send.mock.calls[0]![0].message).toBe("RangeError");
	});

	it("never throws when sending fails, synchronously or not", () => {
		const rejecting = createClientErrorReporter({
			send: () => Promise.reject(new Error("offline")),
		});
		const throwing = createClientErrorReporter({
			send: () => {
				throw new Error("fetch missing");
			},
		});

		expect(() => rejecting.report(new Error("a"), "window")).not.toThrow();
		expect(() => throwing.report(new Error("b"), "window")).not.toThrow();
	});
});

describe("installGlobalErrorReporting", () => {
	const ORIGIN = "https://adcca.pt";

	/** A stand-in for window: real ErrorEvents on jsdom's window trip Vitest's own uncaught-error tracking. */
	function fakeWindow() {
		const target = new EventTarget();
		return Object.assign(target, { location: { origin: ORIGIN } }) as unknown as Window;
	}

	function errorEvent(init: ErrorEventInit) {
		return new ErrorEvent("error", init);
	}

	function rejectionEvent(reason: unknown) {
		const event = new Event("unhandledrejection");
		Object.defineProperty(event, "reason", { value: reason });
		return event;
	}

	it("reports uncaught errors from the site's own scripts", () => {
		const report = vi.fn();
		const target = fakeWindow();
		installGlobalErrorReporting({ report }, target);
		const error = new Error("render failed");

		target.dispatchEvent(
			errorEvent({ error, message: error.message, filename: `${ORIGIN}/assets/app.js` }),
		);

		expect(report).toHaveBeenCalledWith(error, "window");
	});

	it("reports an error that arrives as a bare message", () => {
		const report = vi.fn();
		const target = fakeWindow();
		installGlobalErrorReporting({ report }, target);

		target.dispatchEvent(
			errorEvent({ message: "Unexpected token", filename: `${ORIGIN}/assets/app.js` }),
		);

		expect(report).toHaveBeenCalledWith("Unexpected token", "window");
	});

	it("ignores errors from scripts on other origins", () => {
		const report = vi.fn();
		const target = fakeWindow();
		installGlobalErrorReporting({ report }, target);

		target.dispatchEvent(
			errorEvent({ message: "injected", filename: "chrome-extension://abc/content.js" }),
		);

		expect(report).not.toHaveBeenCalled();
	});

	it("reports unhandled promise rejections", () => {
		const report = vi.fn();
		const target = fakeWindow();
		installGlobalErrorReporting({ report }, target);
		const reason = new Error("rejected");

		target.dispatchEvent(rejectionEvent(reason));

		expect(report).toHaveBeenCalledWith(reason, "promise");
	});

	it("stops reporting after cleanup", () => {
		const report = vi.fn();
		const target = fakeWindow();
		const cleanup = installGlobalErrorReporting({ report }, target);
		cleanup();

		target.dispatchEvent(errorEvent({ error: new Error("late"), message: "late" }));
		target.dispatchEvent(rejectionEvent(new Error("late")));

		expect(report).not.toHaveBeenCalled();
	});
});
