import { describe, expect, it } from "vitest";
import { t } from "./t";

describe("t() helper", () => {
	it("resolves simple key", () => {
		expect(t("common.loading")).toBe("A carregar...");
	});

	it("resolves nested keys", () => {
		expect(t("common.edit")).toBe("Editar");
		expect(t("common.save")).toBe("Guardar");
	});

	it("interpolates single placeholder", () => {
		expect(t("common.errorGeneric", { action: "guardar" })).toBe("Erro ao guardar.");
	});

	it("resolves birthday email settings labels", () => {
		expect(t("admin.settings.birthdayEmail.toggle")).toBe(
			"Enviar email de felicitações de aniversário",
		);
		expect(t("admin.settings.emailTemplates.birthdayCongratulations")).toBe(
			"Felicitações de aniversário",
		);
	});

	it("returns key when path not found", () => {
		// @ts-expect-error — testing runtime fallback for invalid key
		expect(t("nonexistent.key")).toBe("nonexistent.key");
	});

	it("returns key when intermediate path is not object", () => {
		// @ts-expect-error — testing runtime fallback
		expect(t("common.loading.deep")).toBe("common.loading.deep");
	});

	it("leaves unreplaced placeholders intact", () => {
		// Use errorGeneric but pass wrong param name
		// @ts-expect-error — testing runtime behavior
		expect(t("common.errorGeneric", { wrong: "x" })).toBe("Erro ao {{action}}.");
	});
});
