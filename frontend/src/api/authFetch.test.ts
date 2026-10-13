import { afterEach, describe, expect, it, vi } from "vitest";
import { authFetch, setTokenProvider, setUnauthorizedHandler } from "./authFetch";

describe("authFetch", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("sends the bearer token", async () => {
		const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
		vi.stubGlobal("fetch", fetchMock);
		setTokenProvider(async () => "tok");

		await authFetch("/api/v1/admin/x");

		expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer tok");
	});

	it("signs out locally before sending a 401 to the login page", async () => {
		vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
		const location = { href: "/admin" };
		vi.stubGlobal("location", location);
		const signOut = vi.fn(() => expect(location.href).toBe("/admin"));
		setUnauthorizedHandler(signOut);

		await expect(authFetch("/api/v1/admin/x")).rejects.toThrow("A sessão expirou");

		expect(signOut).toHaveBeenCalledOnce();
		expect(location.href).toBe("/login");
	});
});
