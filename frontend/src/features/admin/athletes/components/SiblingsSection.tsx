import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AthleteDetail, AthleteListItem, AthleteSibling } from "@/api/athletes";
import { fetchAthletes, linkSibling, unlinkSibling } from "@/api/athletes";
import { formatSchoolYear } from "@/utils/schoolYear";

interface SiblingsSectionProps {
	athlete: AthleteDetail;
	athleteId: string;
	onUpdate: (updated: AthleteDetail) => void;
	onError: (msg: string) => void;
}

export function SiblingsSection({
	athlete,
	athleteId,
	onUpdate,
	onError,
}: Readonly<SiblingsSectionProps>) {
	const navigate = useNavigate();
	const [showLinkSibling, setShowLinkSibling] = useState(false);
	const [siblingSearch, setSiblingSearch] = useState("");
	const [allAthletes, setAllAthletes] = useState<AthleteListItem[]>([]);
	const [linkingId, setLinkingId] = useState<string | null>(null);
	const siblingSearchRef = useRef<HTMLInputElement>(null);
	const [siblingConfirm, setSiblingConfirm] = useState<{
		action: "link" | "unlink";
		siblingId: string;
		siblingName: string;
	} | null>(null);

	async function confirmSiblingAction() {
		if (!siblingConfirm) return;
		const { action, siblingId } = siblingConfirm;
		setLinkingId(siblingId);
		setSiblingConfirm(null);
		try {
			const updated =
				action === "link"
					? await linkSibling(athleteId, siblingId)
					: await unlinkSibling(athleteId, siblingId);
			onUpdate(updated);
			if (action === "link") {
				setShowLinkSibling(false);
				setSiblingSearch("");
			}
		} catch (err) {
			onError(err instanceof Error ? err.message : "Erro ao atualizar irmão.");
		} finally {
			setLinkingId(null);
		}
	}

	return (
		<div className="space-y-3">
			{(athlete.siblings ?? []).length === 0 ? (
				<p className="text-sm text-text-light">Sem irmãos registados.</p>
			) : (
				<div className="flex flex-wrap gap-3">
					{athlete.siblings.map((sibling) => (
						<SiblingCard
							key={sibling.id}
							sibling={sibling}
							linkingId={linkingId}
							onNavigate={() => navigate(`/admin/atletas/${sibling.id}`)}
							onUnlink={() =>
								setSiblingConfirm({
									action: "unlink",
									siblingId: sibling.id,
									siblingName: sibling.name,
								})
							}
						/>
					))}
				</div>
			)}

			<button
				type="button"
				onClick={() => {
					if (!showLinkSibling) {
						fetchAthletes()
							.then(setAllAthletes)
							.catch(() => {});
					}
					setShowLinkSibling((v) => !v);
					setSiblingSearch("");
					setTimeout(() => siblingSearchRef.current?.focus(), 50);
				}}
				className="text-sm text-primary hover:underline cursor-pointer"
			>
				{showLinkSibling ? "Cancelar" : "+ Ligar irmão/ã"}
			</button>

			{showLinkSibling && (
				<div className="mt-2 rounded-lg border border-border p-3">
					<input
						ref={siblingSearchRef}
						type="text"
						placeholder="Pesquisar atleta por nome..."
						value={siblingSearch}
						onChange={(e) => setSiblingSearch(e.target.value)}
						className="w-full rounded border border-border px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
					/>
					<div className="mt-2 max-h-48 overflow-y-auto space-y-1">
						{allAthletes
							.filter(
								(a) =>
									a.id !== athleteId &&
									!athlete.siblings.some((s) => s.id === a.id) &&
									a.name.toLowerCase().includes(siblingSearch.toLowerCase()),
							)
							.slice(0, 10)
							.map((a) => (
								<button
									key={a.id}
									type="button"
									onClick={() =>
										setSiblingConfirm({ action: "link", siblingId: a.id, siblingName: a.name })
									}
									disabled={linkingId === a.id}
									className="w-full text-left rounded px-3 py-2 text-sm hover:bg-bg-light disabled:opacity-50 cursor-pointer"
								>
									<span className="font-medium">{a.name}</span>
									<span className="ml-2 text-xs text-text-light">
										{new Date(a.birthDate).toLocaleDateString("pt-PT")} · {a.parentName}
									</span>
								</button>
							))}
						{siblingSearch.length > 0 &&
							allAthletes.filter(
								(a) =>
									a.id !== athleteId &&
									!athlete.siblings.some((s) => s.id === a.id) &&
									a.name.toLowerCase().includes(siblingSearch.toLowerCase()),
							).length === 0 && (
								<p className="text-xs text-text-light px-3 py-2">Nenhum atleta encontrado.</p>
							)}
					</div>
				</div>
			)}

			{/* Confirm dialog */}
			{siblingConfirm && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
						<h3 className="font-heading text-lg font-semibold text-gray-800">
							{siblingConfirm.action === "link" ? "Ligar irmão/ã" : "Remover ligação"}
						</h3>
						<p className="mt-3 text-sm text-text-light">
							{siblingConfirm.action === "link" ? (
								<>
									Tem a certeza que pretende ligar <strong>{siblingConfirm.siblingName}</strong>{" "}
									como irmão/ã de <strong>{athlete.name}</strong>?
								</>
							) : (
								<>
									Tem a certeza que pretende remover a ligação de irmão/ã com{" "}
									<strong>{siblingConfirm.siblingName}</strong>?
								</>
							)}
						</p>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={() => setSiblingConfirm(null)}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={confirmSiblingAction}
								className={
									siblingConfirm.action === "link"
										? "rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
										: "rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer"
								}
							>
								{siblingConfirm.action === "link" ? "Ligar" : "Remover"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

function SiblingCard({
	sibling,
	linkingId,
	onNavigate,
	onUnlink,
}: Readonly<{
	sibling: AthleteSibling;
	linkingId: string | null;
	onNavigate: () => void;
	onUnlink: () => void;
}>) {
	return (
		<div className="flex items-center gap-3 rounded-lg border border-border p-3">
			<button
				type="button"
				onClick={onNavigate}
				className="flex items-center gap-3 hover:opacity-75 transition cursor-pointer"
			>
				<div className="h-10 w-10 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-xs font-semibold text-gray-500">
					{sibling.name.charAt(0)}
				</div>
				<div className="text-left">
					<p className="text-sm font-medium text-gray-800">{sibling.name}</p>
					<p className="text-xs text-text-light">
						{sibling.gender === "M" ? "M" : "F"} ·{" "}
						{new Date(sibling.birthDate).toLocaleDateString("pt-PT")}
						{sibling.schoolYear && ` · ${formatSchoolYear(sibling.schoolYear)}`}
					</p>
				</div>
			</button>
			<button
				type="button"
				onClick={onUnlink}
				disabled={linkingId === sibling.id}
				className="ml-auto text-xs text-red-500 hover:text-red-700 disabled:opacity-50 cursor-pointer"
				title="Remover ligação"
			>
				✕
			</button>
		</div>
	);
}
