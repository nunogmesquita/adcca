import { createContext, type ReactNode, useContext } from "react";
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
	if (state.status === "loading") return <>{loading}</>;
	if (state.status === "error") return <>{error(state.reload)}</>;
	return (
		<ParentPortalContext.Provider value={{ me: state.data, reload: state.reload }}>
			{children}
		</ParentPortalContext.Provider>
	);
}

export function useParentPortal(): ParentPortalValue {
	const value = useContext(ParentPortalContext);
	if (!value) throw new Error("useParentPortal outside ParentPortalProvider");
	return value;
}
