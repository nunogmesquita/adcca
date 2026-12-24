import type { ReactNode } from "react";

/** The frame of the Loja's inner pages: white, and a little narrower than the site. */
export function ShopPageFrame({ children }: Readonly<{ children: ReactNode }>) {
	return (
		<div className="min-h-[60svh] bg-surface">
			<div className="container max-w-[76rem] pt-6 pb-14">{children}</div>
		</div>
	);
}
