import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { TeamAthlete } from "@/api/teams.ts";
import { Button, ConfirmDialog, Dialog, DialogFooter } from "@/components/ui";

interface JerseyNumberDialogProps {
	athlete: TeamAthlete;
	teammates: TeamAthlete[];
	onConfirm: (jersey: number | null) => void;
	onCancel: () => void;
}

export function JerseyNumberDialog({
	athlete,
	teammates,
	onConfirm,
	onCancel,
}: Readonly<JerseyNumberDialogProps>) {
	const [value, setValue] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);
	const [duplicateOwner, setDuplicateOwner] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, []);

	function getDuplicateOwner(num: number): string | null {
		const other = teammates.find((t) => t.id !== athlete.id && t.jerseyNumber === num);
		return other?.name ?? null;
	}

	function handleSubmit() {
		const trimmed = value.trim();
		if (trimmed === "") {
			onConfirm(null);
			return;
		}
		const num = Number.parseInt(trimmed, 10);
		if (Number.isNaN(num) || num < 0) return;
		const owner = getDuplicateOwner(num);
		if (owner) {
			setDuplicateOwner(owner);
			setShowDuplicateConfirm(true);
		} else {
			onConfirm(num);
		}
	}

	function handleKeyDown(e: React.KeyboardEvent) {
		if (e.key === "Enter") handleSubmit();
		if (e.key === "Escape") onCancel();
	}

	return (
		<>
			<Dialog
				open={!showDuplicateConfirm}
				onClose={onCancel}
				title={`Número — ${athlete.name}`}
				maxWidth="max-w-xs"
			>
				<input
					ref={inputRef}
					type="number"
					min={0}
					value={value}
					onChange={(e) => setValue(e.target.value)}
					onKeyDown={handleKeyDown}
					className="w-full rounded border border-border bg-white px-3 py-2 text-center text-lg font-bold text-primary focus:border-primary focus:outline-none"
					placeholder="Sem número"
				/>
				<DialogFooter>
					<Button variant="outline" onClick={onCancel}>
						Cancelar
					</Button>
					<Button onClick={handleSubmit}>Guardar</Button>
				</DialogFooter>
			</Dialog>
			<ConfirmDialog
				open={showDuplicateConfirm}
				title="Número já atribuído"
				message={`O número ${value} já está atribuído a ${duplicateOwner}. Deseja continuar?`}
				confirmLabel="Confirmar"
				variant="primary"
				onConfirm={() => onConfirm(Number.parseInt(value, 10))}
				onCancel={onCancel}
			/>
		</>
	);
}
