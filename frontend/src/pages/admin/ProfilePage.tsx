import type React from "react";
import { useState } from "react";
import { useAuth } from "../../auth/AuthContext";

export function ProfilePage() {
	const { user, updateProfile, changePassword } = useAuth();

	const [name, setName] = useState(user?.name ?? "");
	const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [profileLoading, setProfileLoading] = useState(false);

	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [passwordMsg, setPasswordMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [passwordLoading, setPasswordLoading] = useState(false);

	async function handleProfileSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setProfileMsg(null);
		setProfileLoading(true);
		try {
			await updateProfile({ name });
			setProfileMsg({ ok: true, text: "Perfil atualizado com sucesso." });
		} catch (err) {
			setProfileMsg({
				ok: false,
				text: err instanceof Error ? err.message : "Erro ao atualizar perfil.",
			});
		}
		setProfileLoading(false);
	}

	async function handlePasswordSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setPasswordMsg(null);
		if (newPassword !== confirmPassword) {
			setPasswordMsg({ ok: false, text: "As palavras-passe não coincidem." });
			return;
		}
		if (newPassword.length < 8) {
			setPasswordMsg({ ok: false, text: "A palavra-passe deve ter pelo menos 8 caracteres." });
			return;
		}
		setPasswordLoading(true);
		try {
			await changePassword(currentPassword, newPassword);
			setPasswordMsg({ ok: true, text: "Palavra-passe alterada com sucesso." });
			setCurrentPassword("");
			setNewPassword("");
			setConfirmPassword("");
		} catch (err) {
			setPasswordMsg({
				ok: false,
				text: err instanceof Error ? err.message : "Erro ao alterar palavra-passe.",
			});
		}
		setPasswordLoading(false);
	}

	return (
		<div className="max-w-md space-y-8">
			<h1 className="font-heading text-xl font-semibold text-gray-800">O meu perfil</h1>

			{/* Profile info */}
			<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
				<h2 className="mb-4 text-sm font-semibold text-gray-700">Informação pessoal</h2>
				<form onSubmit={handleProfileSubmit} className="space-y-4">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="profile-name">
							Nome
						</label>
						<input
							id="profile-name"
							type="text"
							value={name}
							onChange={(e) => setName(e.target.value)}
							required
							className="form-input"
						/>
					</div>
					{profileMsg && <Feedback ok={profileMsg.ok} text={profileMsg.text} />}
					<button
						type="submit"
						disabled={profileLoading}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
					>
						{profileLoading ? "A guardar..." : "Guardar"}
					</button>
				</form>
			</section>

			{/* Change password */}
			<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
				<h2 className="mb-4 text-sm font-semibold text-gray-700">Alterar palavra-passe</h2>
				<form onSubmit={handlePasswordSubmit} className="space-y-4">
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
							htmlFor="current-password"
						>
							Palavra-passe atual
						</label>
						<input
							id="current-password"
							type="password"
							value={currentPassword}
							onChange={(e) => setCurrentPassword(e.target.value)}
							required
							className="form-input"
						/>
					</div>
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="new-password">
							Nova palavra-passe
						</label>
						<input
							id="new-password"
							type="password"
							value={newPassword}
							onChange={(e) => setNewPassword(e.target.value)}
							required
							minLength={8}
							className="form-input"
						/>
					</div>
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
							htmlFor="confirm-new-password"
						>
							Confirmar nova palavra-passe
						</label>
						<input
							id="confirm-new-password"
							type="password"
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
							required
							minLength={8}
							className="form-input"
						/>
					</div>
					{passwordMsg && <Feedback ok={passwordMsg.ok} text={passwordMsg.text} />}
					<button
						type="submit"
						disabled={passwordLoading}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
					>
						{passwordLoading ? "A guardar..." : "Alterar palavra-passe"}
					</button>
				</form>
			</section>
		</div>
	);
}

function Feedback({ ok, text }: Readonly<{ ok: boolean; text: string }>) {
	return (
		<div
			className={`rounded-lg border p-3 text-xs ${ok ? "border-green-300 bg-green-50 text-green-700" : "border-red-300 bg-red-50 text-red-700"}`}
		>
			{text}
		</div>
	);
}
