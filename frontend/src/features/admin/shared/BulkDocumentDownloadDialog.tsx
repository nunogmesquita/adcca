import { useState } from "react";
import type { DocumentType } from "@/api/documents";
import { Alert, Button, Dialog, LoadingState } from "@/components/ui";
import { useAsync } from "@/hooks/useAsync";
import { t } from "@/i18n";
import { downloadDocumentsZip } from "@/utils/documentDownload";
import { safeName } from "@/utils/pdfUtils";
import { BulkSelectionList, type SelectionGroup, type SelectionItem } from "./BulkSelectionList";
import { useCheckboxSet } from "./useCheckboxSet";

/** The full record of an athlete, a parent or a coach: the documents the club holds for them. */
interface DocumentHolder {
	readonly documents: readonly {
		readonly docType: string;
		readonly downloadUrl: string | null;
		readonly fileName: string;
	}[];
	readonly photoUrl?: string | null;
}

interface BulkDocumentDownloadDialogProps<T extends SelectionItem> {
	/** The document's name, such as "Fotos". */
	readonly document: string;
	/** Whose documents they are, such as "Atletas". */
	readonly entity: string;
	readonly people: readonly T[];
	readonly docType: DocumentType;
	readonly fetchById: (id: string) => Promise<DocumentHolder>;
	/** Names each file: "foto" makes "foto_Joao_Silva.jpg". */
	readonly filePrefix: string;
	/** The ZIP of everything ticked. */
	readonly zipName: string;
	/** Sections with their own ZIP button. */
	readonly groups?: readonly SelectionGroup<T>[];
	readonly onClose: () => void;
}

/**
 * Downloads one kind of document (photos, CC cards, ...) of many people as a ZIP. Unlike
 * BulkPdfDialog, no PDF is generated: the files the club holds are bundled as they are.
 */
export function BulkDocumentDownloadDialog<T extends SelectionItem>({
	document,
	entity,
	people,
	docType,
	fetchById,
	filePrefix,
	zipName,
	groups,
	onClose,
}: BulkDocumentDownloadDialogProps<T>) {
	const selection = useCheckboxSet(people.map((p) => p.id));
	const [downloading, setDownloading] = useState(false);
	const [skipped, setSkipped] = useState(0);
	const chosen = people.filter((p) => selection.selected.has(p.id));
	const files = useAsync(
		async () =>
			new Map(
				await Promise.all(
					people.map(async (p) => [p.id, fileOf(await fetchById(p.id), docType)] as const),
				),
			),
		[],
	);
	const busy = files.status !== "ready" || downloading;

	const download = async (list: readonly T[], name: string) => {
		setDownloading(true);
		setSkipped(0);
		try {
			const entries = list.map((person) => {
				const { url = null, extension = "pdf" } = files.data?.get(person.id) ?? {};
				return { url, filename: `${filePrefix}_${safeName(person.name)}.${extension}` };
			});
			const result = await downloadDocumentsZip(entries, name);
			if (result.skipped > 0) setSkipped(result.skipped);
			else onClose();
		} finally {
			setDownloading(false);
		}
	};

	return (
		<Dialog
			open
			onClose={onClose}
			title={t("admin.documentsDropdown.documentTitle", { document, entity })}
			description={t("admin.documentsDropdown.selectSubtitle")}
		>
			<BulkSelectionList
				items={people}
				selection={selection}
				groups={groups}
				actions={
					<Button
						size="sm"
						disabled={busy || chosen.length === 0}
						onClick={() => download(chosen, zipName)}
					>
						{chosen.length > 1
							? t("admin.documentsDropdown.downloadSelection")
							: t("admin.documentsDropdown.downloadSelectionSingle")}
					</Button>
				}
				groupActions={(group) => (
					<Button size="sm" disabled={busy} onClick={() => download(group.items, group.zipName)}>
						ZIP
					</Button>
				)}
				note={(person) =>
					files.data?.get(person.id)?.url === null && (
						<span className="text-xs text-text-light">
							{t("admin.documentsDropdown.semDocumento")}
						</span>
					)
				}
			/>

			{files.status === "loading" && <LoadingState className="mt-3" />}
			{files.status === "error" && <Alert className="mt-3">{t("common.loadError")}</Alert>}
			{downloading && (
				<p className="mt-3 text-xs text-text-light">{t("admin.athletes.processing")}</p>
			)}
			{skipped > 0 && (
				<p className="mt-3 text-xs text-status-warning-text">
					{t("admin.documentsDropdown.skippedMessage", { count: skipped })}
				</p>
			)}

			<div className="mt-4 flex justify-end">
				<Button variant="outline" onClick={onClose} disabled={downloading}>
					{t("common.close")}
				</Button>
			</div>
		</Dialog>
	);
}

/** Where someone's document is and its extension; no URL when the club does not hold it. */
function fileOf(holder: DocumentHolder, docType: DocumentType) {
	const document = holder.documents.find((d) => d.docType === docType);
	return {
		url: (docType === "PHOTO" ? holder.photoUrl : null) ?? document?.downloadUrl ?? null,
		extension: document?.fileName.includes(".") ? document.fileName.split(".").pop() : "pdf",
	};
}
