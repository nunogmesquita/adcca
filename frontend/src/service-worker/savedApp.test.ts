import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { type AppFiles, answer, forgetOldVersions, saveApp } from "./savedApp";

const SITE = "https://site.test";

/** The browser's Cache, as far as the worker uses it. */
class MemoryCache {
	readonly entries = new Map<string, Response>();
	keys = async () => [...this.entries.keys()].map((url) => new Request(url));
	match = async (url: string) => this.entries.get(url)?.clone();
	put = async (url: string, response: Response) => void this.entries.set(url, response);
	delete = async (request: Request) => this.entries.delete(request.url);
}

let stores: Map<string, MemoryCache>;
/** What the site serves, by path or full address; anything else answers 404. */
let served: Record<string, string>;
const download = vi.fn<(url: string | Request, init?: RequestInit) => Promise<Response>>();
const deleteDatabase = vi.fn();

const sha256 = (content: string) =>
	`sha256-${createHash("sha256").update(content).digest("base64")}`;

/** A build with these files, which the site now serves. */
function release(files: Record<string, string>): AppFiles {
	served = { ...served, ...files };
	return new Map(Object.entries(files).map(([path, content]) => [path, sha256(content)]));
}

const get = (url: string) => new Request(new URL(url, SITE));
/** Opening an address; the browser does not let a test build such a request itself. */
const open = (path: string) => ({ url: SITE + path, method: "GET", mode: "navigate" }) as Request;
const textOf = async (response: Promise<Response> | null) => (await response)?.text();
const downloaded = () => download.mock.calls.map(([url]) => url).sort();

beforeEach(() => {
	stores = new Map();
	served = {};
	deleteDatabase.mockReset();
	download.mockReset();
	download.mockImplementation(async (url, init) => {
		const content = served[typeof url === "string" ? url : url.url];
		if (content === undefined) return new Response("Fora de jogo", { status: 404 });
		// As the browser does with content that is not what the caller expects.
		if (init?.integrity && init.integrity !== sha256(content)) throw new TypeError("integrity");
		return new Response(content);
	});
	vi.stubGlobal("location", { origin: SITE });
	vi.stubGlobal("fetch", download);
	vi.stubGlobal("indexedDB", { deleteDatabase });
	vi.stubGlobal("caches", {
		open: async (name: string) => {
			const cache = stores.get(name) ?? new MemoryCache();
			stores.set(name, cache);
			return cache;
		},
		keys: async () => [...stores.keys()],
		delete: async (name: string) => stores.delete(name),
	});
});

describe("the app saved on the device", () => {
	it("answers every address of the panel, and each file of the build, with no network", async () => {
		const files = release({ "/index.html": "<app>", "/assets/coach-a1.js": "coach()" });
		await saveApp(files);
		served = {};

		expect(await textOf(answer(open("/treinador/equipas/7/jogos/9"), files))).toBe("<app>");
		expect(await textOf(answer(get("/assets/coach-a1.js"), files))).toBe("coach()");
	});

	it("downloads only what changed when a new version comes", async () => {
		await saveApp(release({ "/index.html": "<app 1>", "/assets/coach-a1.js": "coach()" }));
		download.mockClear();

		const next = release({
			"/index.html": "<app 2>",
			"/assets/coach-a1.js": "coach()",
			"/assets/game-b2.js": "game()",
		});
		await saveApp(next);

		expect(downloaded()).toEqual(["/assets/game-b2.js", "/index.html"]);
		expect(await textOf(answer(open("/treinador"), next))).toBe("<app 2>");
	});

	it("asks the site, not the browser's own copy, for a file whose name stays the same", async () => {
		await saveApp(release({ "/index.html": "<app>", "/assets/coach-a1.js": "coach()" }));

		const cacheOf = (path: string) => download.mock.calls.find(([url]) => url === path)?.[1]?.cache;
		expect(cacheOf("/index.html")).toBe("no-cache");
		expect(cacheOf("/assets/coach-a1.js")).toBe("default");
	});

	it.each([
		["is missing", { "/assets/game-b2.js": undefined }],
		["is not the one that was built", { "/index.html": "<app 1>" }],
	])("keeps the version in use when a file of the new one %s", async (_, wrong) => {
		const inUse = release({ "/index.html": "<app 1>" });
		await saveApp(inUse);
		const next = release({ "/index.html": "<app 2>", "/assets/game-b2.js": "game()" });
		served = { ...served, ...wrong } as Record<string, string>;

		await expect(saveApp(next)).rejects.toThrow();

		expect(await textOf(answer(open("/treinador"), inUse))).toBe("<app 1>");
	});

	it("deletes earlier versions and what Workbox kept, and nothing else", async () => {
		await saveApp(release({ "/index.html": "<app 1>", "/assets/coach-a1.js": "coach()" }));
		await caches.open("workbox-precache-v2-https://site.test/treinador");
		await caches.open("google-fonts");
		await caches.open("something-else");
		const next = release({ "/index.html": "<app 2>" });
		await saveApp(next);

		await forgetOldVersions(next);

		expect(stores.get("adcca-app")?.entries.size).toBe(1);
		expect(await textOf(answer(open("/treinador"), next))).toBe("<app 2>");
		expect([...stores.keys()]).toEqual(["adcca-app", "google-fonts", "something-else"]);
		expect(deleteDatabase).toHaveBeenCalledWith("workbox-expiration");
	});

	it.each([
		["no longer has it", async () => void stores.clear()],
		[
			"cannot read its copy",
			async () =>
				void vi.stubGlobal("caches", { open: () => Promise.reject(new Error("damaged")) }),
		],
	])("asks the site for a file when the device %s", async (_, lose) => {
		const files = release({ "/assets/coach-a1.js": "coach()" });
		await saveApp(files);
		served[`${SITE}/assets/coach-a1.js`] = "coach()";
		await lose();

		expect(await textOf(answer(get("/assets/coach-a1.js"), files))).toBe("coach()");
	});

	it("leaves everything else to the browser", () => {
		const files = release({ "/index.html": "<app>", "/assets/coach-a1.js": "coach()" });

		expect(answer(get("https://api.site.test/api/v1/coach/teams"), files)).toBeNull();
		expect(answer(get("/docs/regulamento.pdf"), files)).toBeNull();
		expect(answer(get("https://other.test/assets/coach-a1.js"), files)).toBeNull();
		expect(answer(new Request(`${SITE}/assets/coach-a1.js`, { method: "POST" }), files)).toBeNull();
	});
});

describe("the fonts", () => {
	const FONT = "https://fonts.gstatic.com/s/icons.woff2";
	const files: AppFiles = new Map();

	it("are kept from the first time they load", async () => {
		served[FONT] = "icons";
		expect(await textOf(answer(get(FONT), files))).toBe("icons");
		served = {};

		expect(await textOf(answer(get(FONT), files))).toBe("icons");
		expect(download).toHaveBeenCalledOnce();
	});

	it("are not kept when the answer is an error", async () => {
		expect((await answer(get(FONT), files))?.status).toBe(404);
		served[FONT] = "icons";

		expect(await textOf(answer(get(FONT), files))).toBe("icons");
	});

	it("still show when the device has no room to keep them", async () => {
		served[FONT] = "icons";
		const cache = (await caches.open("google-fonts")) as unknown as MemoryCache;
		cache.put = () => Promise.reject(new Error("QuotaExceededError"));

		expect(await textOf(answer(get(FONT), files))).toBe("icons");
	});

	it("make room for new ones, the oldest first, after twenty", async () => {
		for (let i = 1; i <= 21; i++) {
			served[`${FONT}?${i}`] = `font ${i}`;
			await answer(get(`${FONT}?${i}`), files);
		}

		const kept = [...(stores.get("google-fonts")?.entries.keys() ?? [])];
		expect(kept).toHaveLength(20);
		expect(kept).not.toContain(`${FONT}?1`);
		expect(kept).toContain(`${FONT}?21`);
	});
});
