import type { ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useAsync } from "@/hooks/useAsync";
import { AdminPageLoad } from "./AdminPageLoad";

interface NewCampBookingProps<E> {
	/** The camp's page, which opens this one for the edition chosen there. */
	readonly listPath: string;
	readonly fetchEdition: (id: string) => Promise<E>;
	/** The form, once the edition is known. */
	readonly children: (edition: E) => ReactNode;
}

/** The page of a new camp booking, for the edition in the address (`?edition=`). */
export function NewCampBooking<E>({ listPath, fetchEdition, children }: NewCampBookingProps<E>) {
	const editionId = useSearchParams()[0].get("edition") ?? "";
	const edition = useAsync(() => fetchEdition(editionId), [editionId], editionId !== "");

	// A reload or a typed address can lose the edition: back to the list, to choose it again.
	if (!editionId) return <Navigate to={listPath} replace />;
	return edition.status === "ready" ? children(edition.data) : <AdminPageLoad load={edition} />;
}
