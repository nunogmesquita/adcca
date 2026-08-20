import { type ReactNode, createContext, useContext } from "react";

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
