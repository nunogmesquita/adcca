import { expect, it } from "vitest";
import { ApiError, NetworkError } from "@/api/http";
import { errorMessage } from "./errorMessage";

it("gives the server's reason, and says when there is no connection", () => {
	expect(errorMessage(new ApiError("Preço deve ser positivo", 400), "Falhou")).toBe(
		"Preço deve ser positivo",
	);
	expect(errorMessage(new NetworkError(), "Falhou")).toMatch(/^Sem ligação/);
});

it("keeps a bug's English message from the user", () => {
	expect(errorMessage(new TypeError("x is not a function"), "Falhou")).toBe("Falhou");
	expect(errorMessage("odd", "Falhou")).toBe("Falhou");
	expect(errorMessage(new Error(""), null)).toBeNull();
});
