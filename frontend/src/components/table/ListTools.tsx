import { createContext, useContext } from "react";
import type { MenuAction } from "@/components/ui/ActionMenu";

/** What a list hands to the page around it on phones: its tools and a one-line summary. */
export interface ListTools {
	/** Read when the menu opens, so labels and handlers are current. */
	actions: () => MenuAction[];
	/** E.g. "3 de 5 encomendas". */
	summary: string;
}

interface ListToolsRegistry {
	register: (tools: ListTools | null) => void;
}

/**
 * Lets a DataTable put its tools (sort, fields, select, print, export) into the page header's
 * menu on phones, instead of a toolbar of its own above the rows.
 */
export const ListToolsContext = createContext<ListToolsRegistry | null>(null);

export function useListToolsRegistry(): ListToolsRegistry | null {
	return useContext(ListToolsContext);
}
