import { createContext, type ReactNode, useContext, useRef } from "react";
import { fetchPortalMe, type PortalMe } from "@/api/parentPortal";
import { usePortalData } from "../hooks/usePortalData";

interface ParentPortalValue {
	me: PortalMe;
	reload: () => void;
}

const ParentPortalContext = createContext<ParentPortalValue | null>(null);

/**
 * A guardian counts as archived only while every athlete is: a flag left behind after an athlete
 * was restored would otherwise say they have no activities, and lock their identity fields.
 */
function settled(me: PortalMe): PortalMe {
	return me.archived && !me.children.every((c) => c.archived) ? { ...me, archived: false } : me;
}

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
	const loaded = state.status === "ready" ? state.data : last.current;
	if (!loaded) return <>{state.status === "error" ? error(state.reload) : loading}</>;
	return (
		<ParentPortalContext.Provider value={{ me: settled(loaded), reload: state.reload }}>
			{children}
		</ParentPortalContext.Provider>
	);
}

export function useParentPortal(): ParentPortalValue {
	const value = useContext(ParentPortalContext);
	if (!value) throw new Error("useParentPortal outside ParentPortalProvider");
	return value;
}
