import { createContext, type ReactNode, useContext } from "react";

const ReadOnlyContext = createContext(false);

export function ReadOnlyProvider({
	readOnly,
	children,
}: Readonly<{ readOnly: boolean; children: ReactNode }>) {
	return <ReadOnlyContext.Provider value={readOnly}>{children}</ReadOnlyContext.Provider>;
}

export function useReadOnly(): boolean {
	return useContext(ReadOnlyContext);
}

/**
 * Base path of the panel rendering the current page. Admin pages are reused read-only in the
 * coach panel, so their links must stay inside whichever panel the user is in.
 */
export function usePanelBase(): "/admin" | "/treinador" {
	return useReadOnly() ? "/treinador" : "/admin";
}
