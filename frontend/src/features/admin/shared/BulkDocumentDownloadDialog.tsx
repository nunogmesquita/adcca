import { useEffect, useMemo, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { t } from "@/i18n";
import type { DocumentDownloadEntry } from "@/utils/documentDownload";
import { downloadDocumentsZip } from "@/utils/documentDownload";
import type { BulkPdfGroup } from "./BulkPdfDialog";
import { useCheckboxSet } from "./useCheckboxSet";

export interface DocumentDownloadEntity {
	id: string;
	name: string;
}

export interface DocumentUrlResult {
	url: string | null;
	fileName: string | null;
}

const NO_DOCUMENT: DocumentUrlResult = { url: null, fileName: null };

interface BulkDocumentDownloadDialogProps {
	title: string;
	subtitle: string;
	entities: DocumentDownloadEntity[];
	/** Resolves the pre-signed download URL and original file name for a given entity. */
	fetchDocumentUrl: (id: string) => Promise<DocumentUrlResult>;
	buildFilename: (entity: DocumentDownloadEntity, doc: DocumentUrlResult) => string;
	/** Default zip name for the global selection download */
	defaultZipName: string;
	/**
	 * Optional grouping. When provided the list is split into collapsible sections
	 * each with their own ZIP button.
	 */
	groups?: BulkPdfGroup[];
	onClose: () => void;
}

/**
 * Selection dialog for bulk-downloading existing documents (photos, CC cards, ...)
 * as a ZIP. Unlike BulkPdfDialog, no PDF is generated: pre-signed URLs are fetched
 * and the resulting files are bundled as-is.
 */
export function BulkDocumentDownloadDialog({
	title,
	subtitle,
	entities,
	fetchDocumentUrl,
	buildFilename,
	defaultZipName,
	groups,
	onClose,
}: Readonly<BulkDocumentDownloadDialogProps>) {
	const { selected, toggle, toggleAll, toggleGroup } = useCheckboxSet(entities.map((e) => e.id));
	const [docMap, setDocMap] = useState<Map<string, DocumentUrlResult>>(new Map());
	const [loadingUrls, setLoadingUrls] = useState(true);
	const [downloading, setDownloading] = useState(false);
	const [skippedMessage, setSkippedMessage] = useState<string | null>(null);

	const entityMap = useMemo(() => {
		const map = new Map<string, DocumentDownloadEntity>();
		for (const e of entities) map.set(e.id, e);
		return map;
	}, [entities]);

	useEffect(() => {
		let cancelled = false;
		setLoadingUrls(true);
		Promise.all(entities.map(async (e) => [e.id, await fetchDocumentUrl(e.id)] as const)).then(
			(pairs) => {
				if (cancelled) return;
				setDocMap(new Map(pairs));
				setLoadingUrls(false);
			},
		);
		return () => {
			cancelled = true;
		};
		// entities identity changes only when the parent recomputes the filtered list
	}, [entities, fetchDocumentUrl]);

	const buildEntries = (ids: string[]): DocumentDownloadEntry[] => {
		const entries: DocumentDownloadEntry[] = [];
		for (const id of ids) {
			const entity = entityMap.get(id);
			if (!entity) continue;
			const doc = docMap.get(id) ?? NO_DOCUMENT;
			entries.push({ url: doc.url, filename: buildFilename(entity, doc) });
		}
		return entries;
	};

	const runDownload = async (ids: string[], zipName: string) => {
		if (ids.length === 0) return;
		setDownloading(true);
		setSkippedMessage(null);
		try {
			const entries = buildEntries(ids);
			const result = await downloadDocumentsZip(entries, zipName);
			if (result.skipped > 0) {
				setSkippedMessage(t("admin.documentsDropdown.skippedMessage", { count: result.skipped }));
			} else {
				onClose();
			}
		} finally {
			setDownloading(false);
		}
	};

	const handleDownloadSelection = () => runDownload([...selected], defaultZipName);
	const handleDownloadGroup = (ids: string[], zipName: string) => runDownload(ids, zipName);

	const busy = loadingUrls || downloading;

	return (
		<Dialog open={true} onClose={onClose} title={title} description={subtitle} maxWidth="max-w-lg">
			{/* Global controls */}
			<div className="flex flex-wrap items-center justify-between gap-2">
				<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
					<input
						type="checkbox"
						checked={selected.size === entities.length}
						onChange={() => toggleAll(entities.map((e) => e.id))}
						className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
					/>
					{t("admin.shared.selectAll", { count: entities.length })}
				</label>
				<Button size="sm" disabled={busy || selected.size === 0} onClick={handleDownloadSelection}>
					{selected.size > 1
						? t("admin.documentsDropdown.downloadSelection")
						: t("admin.documentsDropdown.downloadSelectionSingle")}
				</Button>
			</div>

			{/* Entity list — grouped or flat */}
			<div className="mt-3 max-h-96 overflow-y-auto border-t border-border pt-3">
				{groups ? (
					<div className="space-y-3">
						{groups.map((group) => {
							const allChecked = group.athleteIds.every((id) => selected.has(id));
							const someChecked = group.athleteIds.some((id) => selected.has(id));
							return (
								<div key={group.key}>
									<div className="flex items-center justify-between mb-1">
										<label className="flex items-center gap-2 text-xs font-semibold text-text-light cursor-pointer">
											<input
												type="checkbox"
												checked={allChecked}
												ref={(el) => {
													if (el) el.indeterminate = someChecked && !allChecked;
												}}
												onChange={() => toggleGroup(group.athleteIds)}
												className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
											/>
											{group.label}
										</label>
										<Button
											size="sm"
											disabled={busy}
											onClick={() => handleDownloadGroup(group.athleteIds, group.zipName)}
										>
											ZIP
										</Button>
									</div>
									<div className="space-y-0.5">
										{group.athleteIds.map((id) => (
											<EntityRow
												key={id}
												entity={entityMap.get(id)}
												checked={selected.has(id)}
												onToggle={() => toggle(id)}
												hasDocument={loadingUrls ? undefined : docMap.get(id)?.url != null}
											/>
										))}
									</div>
								</div>
							);
						})}
					</div>
				) : (
					<div className="space-y-0.5">
						{entities.map((e) => (
							<EntityRow
								key={e.id}
								entity={e}
								checked={selected.has(e.id)}
								onToggle={() => toggle(e.id)}
								hasDocument={loadingUrls ? undefined : docMap.get(e.id)?.url != null}
							/>
						))}
					</div>
				)}
			</div>

			{loadingUrls && <p className="mt-3 text-xs text-text-light">{t("common.loading")}</p>}
			{downloading && (
				<p className="mt-3 text-xs text-text-light">{t("admin.athletes.processing")}</p>
			)}
			{skippedMessage && <p className="mt-3 text-xs text-amber-600">{skippedMessage}</p>}

			<div className="mt-4 flex justify-end">
				<Button variant="outline" onClick={onClose} disabled={downloading}>
					{t("common.close")}
				</Button>
			</div>
		</Dialog>
	);
}

function EntityRow({
	entity,
	checked,
	onToggle,
	hasDocument,
}: Readonly<{
	entity: DocumentDownloadEntity | undefined;
	checked: boolean;
	onToggle: () => void;
	hasDocument: boolean | undefined;
}>) {
	if (!entity) return null;
	return (
		<label className="flex items-center gap-2 rounded px-2 py-1 text-sm text-on-surface hover:bg-bg-light cursor-pointer">
			<input
				type="checkbox"
				checked={checked}
				onChange={onToggle}
				className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
			/>
			<span className="flex-1 truncate">{entity.name}</span>
			{hasDocument === false && (
				<span className="text-xs text-text-light">{t("admin.documentsDropdown.semDocumento")}</span>
			)}
		</label>
	);
}
