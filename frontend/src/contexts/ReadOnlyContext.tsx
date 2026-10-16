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

type PanelBase = "/admin" | "/treinador";

const PanelBaseContext = createContext<PanelBase>("/admin");

/** Says which panel renders the page below, whether or not it is editable there. */
export function PanelBaseProvider({
	base,
	children,
}: Readonly<{ base: PanelBase; children: ReactNode }>) {
	return <PanelBaseContext.Provider value={base}>{children}</PanelBaseContext.Provider>;
}

/**
 * Base path of the panel rendering the current page. Admin pages are reused in the coach panel, so
 * their links must stay inside whichever panel the user is in. This is separate from read-only: a
 * coach edits their own team pages but is still in the coach panel.
 */
export function usePanelBase(): PanelBase {
	return useContext(PanelBaseContext);
}
