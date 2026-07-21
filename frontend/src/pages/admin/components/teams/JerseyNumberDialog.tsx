import { useEffect, useRef, useState } from "react";
import type { TeamAthlete } from "@/api/teams.ts";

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
}: JerseyNumberDialogProps) {
	const [value, setValue] = useState(athlete.jerseyNumber?.toString() ?? "");
	const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);
	const [duplicateOwner, setDuplicateOwner] = useState<string | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, []);

	function getDuplicateOwner(num: number): string | null {
		const other = teammates.find(
			(t) => t.id !== athlete.id && t.jerseyNumber === num,
		);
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

	if (showDuplicateConfirm) {
		return (
			<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
				<div className="w-full max-w-sm rounded-xl border border-border bg-white p-5 shadow-lg">
					<h3 className="text-sm font-semibold text-gray-800 mb-2">
						Número já atribuído
					</h3>
					<p className="text-sm text-gray-600 mb-4">
						O número <span className="font-bold">{value}</span> já está atribuído a{" "}
						<span className="font-bold">{duplicateOwner}</span>. Deseja continuar?
					</p>
					<div className="flex justify-end gap-2">
						<button
							type="button"
							onClick={onCancel}
							className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
						>
							Cancelar
						</button>
						<button
							type="button"
							onClick={() => onConfirm(Number.parseInt(value, 10))}
							className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
						>
							Confirmar
						</button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
			<div className="w-full max-w-xs rounded-xl border border-border bg-white p-5 shadow-lg">
				<h3 className="text-sm font-semibold text-gray-800 mb-3">
					Número — {athlete.name}
				</h3>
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
				<div className="mt-4 flex justify-end gap-2">
					<button
						type="button"
						onClick={onCancel}
						className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
					<button
						type="button"
						onClick={handleSubmit}
						className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
					>
						Guardar
					</button>
				</div>
			</div>
		</div>
	);
}
