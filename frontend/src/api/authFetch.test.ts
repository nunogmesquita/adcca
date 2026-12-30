// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionExpiredError } from "../auth/sessionExpired";
import {
	authFetch,
	setLiveTokenReader,
	setTokenProvider,
	setUnauthorizedHandler,
} from "./authFetch";

describe("authFetch", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("sends the bearer token", async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);
		setTokenProvider(async () => "tok");

		await authFetch("/api/v1/admin/x");

		expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBe("Bearer tok");
	});

	it("marks requests made from the coach panel, and only those", async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);
		setTokenProvider(async () => "tok");

		vi.stubGlobal("location", { href: "/", pathname: "/treinador/equipas" });
		await authFetch("/api/v1/admin/athletes");
		vi.stubGlobal("location", { href: "/", pathname: "/admin/atletas" });
		await authFetch("/api/v1/admin/athletes");

		expect(fetchMock.mock.calls[0]![1].headers["X-Panel"]).toBe("coach");
		expect(fetchMock.mock.calls[1]![1].headers["X-Panel"]).toBeUndefined();
	});

	it("signs out locally before sending a 401 to the login page", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
		const location = { href: "/admin", pathname: "/admin" };
		vi.stubGlobal("location", location);
		const signOut = vi.fn(() => expect(location.href).toBe("/admin"));
		setUnauthorizedHandler(signOut);

		await expect(authFetch("/api/v1/admin/x")).rejects.toThrow("A sessão expirou");

		expect(signOut).toHaveBeenCalledWith("expirada");
		expect(location.href).toBe("/login?motivo=expirada");
	});

	it("does not send the request when the session can no longer be refreshed", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		const location = { href: "/admin", pathname: "/admin" };
		vi.stubGlobal("location", location);
		setTokenProvider(async () => {
			throw new SessionExpiredError();
		});
		const signOut = vi.fn();
		setUnauthorizedHandler(signOut);

		await expect(authFetch("/api/v1/admin/x")).rejects.toThrow("A sessão expirou");

		expect(fetchMock).not.toHaveBeenCalled();
		expect(signOut).toHaveBeenCalledWith("expirada");
		expect(location.href).toBe("/login?motivo=expirada");
	});

	it("keeps the session when refreshing the token fails for another reason (e.g. offline)", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		const location = { href: "/admin", pathname: "/admin" };
		vi.stubGlobal("location", location);
		setTokenProvider(async () => {
			throw Object.assign(new Error("Network error"), { code: "NetworkError" });
		});
		const signOut = vi.fn();
		setUnauthorizedHandler(signOut);

		await expect(authFetch("/api/v1/admin/x")).rejects.toThrow("Network error");

		expect(fetchMock).not.toHaveBeenCalled();
		expect(signOut).not.toHaveBeenCalled();
		expect(location.href).toBe("/admin");
	});

	it("leaves a session signed in again in another tab alone, and reloads to use it", async () => {
		setTokenProvider(async () => "old-token");
		const reload = vi.fn();
		const location = { href: "/admin", pathname: "/admin", search: "", reload };
		vi.stubGlobal("location", location);
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
		const signOut = vi.fn();
		setUnauthorizedHandler(signOut);
		setLiveTokenReader(() => "new-token");

		await expect(authFetch("/api/x")).rejects.toThrow();

		expect(signOut).not.toHaveBeenCalled();
		expect(reload).toHaveBeenCalled();
		expect(location.href).toBe("/admin");
		setLiveTokenReader(() => null);
	});
});
