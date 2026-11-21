import type React from "react";
import { useState } from "react";
import type { AssociationSettings } from "@/api/settings";
import { Button, ConfirmDialog, EmptyState, Icon } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { t } from "@/i18n";
import { CollapsibleSection } from "./CollapsibleSection";

interface SchedulesContentSectionProps {
	form: AssociationSettings;
	onChange: (form: AssociationSettings) => void;
	onSave: (e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) => void;
	loading: boolean;
	message: { ok: boolean; text: string } | null;
}

export function SchedulesContentSection({
	form,
	onChange,
	onSave,
	loading,
	message,
}: Readonly<SchedulesContentSectionProps>) {
	const items = form.schedulesInfoItems;
	const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

	function setItems(next: string[]) {
		onChange({ ...form, schedulesInfoItems: next });
	}

	function updateItem(index: number, value: string) {
		setItems(items.map((item, i) => (i === index ? value : item)));
	}

	function removeItem(index: number) {
		setItems(items.filter((_, i) => i !== index));
	}

	function addItem() {
		setItems([...items, ""]);
	}

	function moveItem(index: number, direction: -1 | 1) {
		const target = index + direction;
		if (target < 0 || target >= items.length) return;
		const next = [...items];
		const [moved] = next.splice(index, 1);
		if (moved === undefined) return;
		next.splice(target, 0, moved);
		setItems(next);
	}

	function confirmDelete() {
		if (deleteIndex !== null) {
			removeItem(deleteIndex);
			setDeleteIndex(null);
		}
	}

	return (
		<CollapsibleSection title={t("admin.settings.schedulesContent.title")}>
			<p className="mb-4 text-xs text-text-light">
				{t("admin.settings.schedulesContent.description")}
			</p>
			<form onSubmit={onSave} className="space-y-4">
				<div className="space-y-2">
					{items.length === 0 && (
						<EmptyState variant="section" message={t("admin.settings.schedulesContent.noItems")} />
					)}
					{items.map((item, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: items are plain strings with no stable id; rows hold no local state
						<div key={index} className="flex items-center gap-2">
							<input
								type="text"
								value={item}
								onChange={(e) => updateItem(index, e.target.value)}
								placeholder={t("admin.settings.schedulesContent.itemPlaceholder")}
								maxLength={300}
								className="form-input min-w-0 flex-1"
							/>
							<div className="flex shrink-0 items-center gap-1">
								<button
									type="button"
									onClick={() => moveItem(index, -1)}
									disabled={index === 0}
									aria-label={t("admin.settings.schedulesContent.moveUp")}
									className="flex h-11 w-11 cursor-pointer md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-dim hover:text-on-surface disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
								>
									<Icon name="arrow_upward" size={18} />
								</button>
								<button
									type="button"
									onClick={() => moveItem(index, 1)}
									disabled={index === items.length - 1}
									aria-label={t("admin.settings.schedulesContent.moveDown")}
									className="flex h-11 w-11 cursor-pointer md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-dim hover:text-on-surface disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
								>
									<Icon name="arrow_downward" size={18} />
								</button>
								<button
									type="button"
									onClick={() => setDeleteIndex(index)}
									aria-label={t("admin.settings.schedulesContent.remove")}
									className="flex h-11 w-11 cursor-pointer md:h-9 md:w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-status-danger-text transition hover:bg-status-danger-bg"
								>
									<Icon name="delete" size={18} />
								</button>
							</div>
						</div>
					))}
				</div>

				<div>
					<Button type="button" variant="outline" size="sm" onClick={addItem}>
						{t("admin.settings.schedulesContent.addItem")}
					</Button>
				</div>

				{message && <Alert tone={message.ok ? "success" : "danger"}>{message.text}</Alert>}

				<div className="flex justify-end border-t border-border pt-4">
					<Button type="submit" loading={loading} loadingText={t("common.saving")}>
						{t("common.save")}
					</Button>
				</div>
			</form>

			<ConfirmDialog
				open={deleteIndex !== null}
				title={t("admin.settings.schedulesContent.deleteTitle")}
				message={t("admin.settings.schedulesContent.deleteConfirmMsg")}
				variant="danger"
				onConfirm={confirmDelete}
				onCancel={() => setDeleteIndex(null)}
			/>
		</CollapsibleSection>
	);
}
