import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { usePortalReturn } from "./usePortalReturn";

const at = (path: string) =>
	// biome-ignore lint/correctness/noComponentHookFactories: a test wrapper bound to one starting path
	function Wrapper({ children }: Readonly<{ children: ReactNode }>) {
		return <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
	};

describe("usePortalReturn", () => {
	it("sends a parent from the portal back to it", () => {
		const { result } = renderHook(() => usePortalReturn(), {
			wrapper: at("/inscricoes/renovacao/a?origem=portal"),
		});

		expect(result.current.fromPortal).toBe(true);
		expect(result.current.done("/")).toBe("/encarregado");
		expect(result.current.verify("/inscricoes/renovacao")).toBe("/login?perfil=encarregado");
	});

	it("keeps the public flow's own exits otherwise", () => {
		const { result } = renderHook(() => usePortalReturn(), {
			wrapper: at("/inscricoes/renovacao/a"),
		});

		expect(result.current.done("/")).toBe("/");
		expect(result.current.verify("/inscricoes/renovacao")).toBe("/inscricoes/renovacao");
	});
});
