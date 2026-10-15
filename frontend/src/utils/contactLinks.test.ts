import { describe, expect, it } from "vitest";
import { telUrl, whatsAppUrl } from "./contactLinks";

describe("telUrl", () => {
	it("keeps the international prefix and drops spaces", () => {
		expect(telUrl("+351 915 448 873")).toBe("tel:+351915448873");
	});
});

describe("whatsAppUrl", () => {
	it("uses the digits only", () => {
		expect(whatsAppUrl("+351 915 448 873")).toBe("https://wa.me/351915448873");
	});

	it("encodes a pre-filled message", () => {
		expect(whatsAppUrl("+351 915 448 873", "Olá, quero saber mais")).toBe(
			"https://wa.me/351915448873?text=Ol%C3%A1%2C%20quero%20saber%20mais",
		);
	});
});
