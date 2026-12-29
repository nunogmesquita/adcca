import type { Coach } from "@/api/coaches";
import type { DocumentInfo, DocumentType } from "@/api/documents";
import { t } from "@/i18n";
import { hasLicences, isPhysio, needsCriminalRecord } from "./sportRules";

/** Every document someone in the equipa técnica can have, in the order the pages show them. */
export const COACH_DOCUMENTS = [
	"PHOTO",
	"CITIZEN_CARD",
	"CRIMINAL_RECORD",
	"TPTD_CERTIFICATE",
	"UEFA_LICENSE",
	"LINK_DECLARATION",
	"SBV_DIPLOMA",
	"SECURITY_COURSE",
	"PHYSIO_LICENCE",
] as const satisfies readonly DocumentType[];

export type CoachDocument = (typeof COACH_DOCUMENTS)[number];

export const coachDocumentLabel = (document: CoachDocument): string =>
	t(`data.coachDocuments.${document}`);

/** Only people with licences have these; losing the licences deletes them. */
export const LICENCE_DOCUMENTS: ReadonlySet<string> = new Set<CoachDocument>([
	"TPTD_CERTIFICATE",
	"UEFA_LICENSE",
	"LINK_DECLARATION",
]);

/** Only a Gestor de Segurança has these; losing the role deletes them. */
export const SECURITY_DOCUMENTS: ReadonlySet<string> = new Set<CoachDocument>([
	"SBV_DIPLOMA",
	"SECURITY_COURSE",
]);

export const hasAnyOf = (documents: ReadonlySet<string>, onFile: readonly DocumentInfo[]) =>
	onFile.some((d) => documents.has(d.docType));

/** The documents a person can have, from what they do and the sports they train. */
export function coachDocumentsOf({
	kind,
	sports,
	securityManager,
	staffRoles = [],
}: Pick<Coach, "kind" | "sports" | "securityManager"> &
	Partial<Pick<Coach, "staffRoles">>): CoachDocument[] {
	return COACH_DOCUMENTS.filter((document) => {
		if (LICENCE_DOCUMENTS.has(document)) return hasLicences(kind, sports);
		if (SECURITY_DOCUMENTS.has(document)) return securityManager;
		if (document === "CRIMINAL_RECORD") return needsCriminalRecord(kind, sports, securityManager);
		if (document === "PHYSIO_LICENCE") return kind === "STAFF" && isPhysio(staffRoles);
		return true;
	});
}
