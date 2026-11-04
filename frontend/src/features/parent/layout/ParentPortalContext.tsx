import { createContext, type ReactNode, useContext, useRef } from "react";
import { fetchPortalMe, type PortalMe } from "@/api/parentPortal";
import { usePortalData } from "../hooks/usePortalData";

interface ParentPortalValue {
	me: PortalMe;
	reload: () => void;
}

const ParentPortalContext = createContext<ParentPortalValue | null>(null);

/** Loads the signed-in parent once for every portal page; pages read it with useParentPortal. */
export function ParentPortalProvider({
	loading,
	error,
	children,
}: Readonly<{ loading: ReactNode; error: (retry: () => void) => ReactNode; children: ReactNode }>) {
	const state = usePortalData(fetchPortalMe, []);
	// After a save the parent's data reloads; the page keeps the last copy meanwhile instead of blanking.
	const last = useRef<PortalMe | null>(null);
	if (state.status === "ready") last.current = state.data;
	const me = state.status === "ready" ? state.data : last.current;
	if (!me) return <>{state.status === "error" ? error(state.reload) : loading}</>;
	return (
		<ParentPortalContext.Provider value={{ me, reload: state.reload }}>
			{children}
		</ParentPortalContext.Provider>
	);
}

export function useParentPortal(): ParentPortalValue {
	const value = useContext(ParentPortalContext);
	if (!value) throw new Error("useParentPortal outside ParentPortalProvider");
	return value;
}
