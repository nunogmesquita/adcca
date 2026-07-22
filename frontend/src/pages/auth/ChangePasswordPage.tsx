import type React from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";

export function ChangePasswordPage() {
	const { completeNewPassword } = useAuth();
	const navigate = useNavigate();
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setError(null);

		if (password !== confirmPassword) {
			setError("As palavras-passe não coincidem");
			return;
		}

		if (password.length < 8) {
			setError("A palavra-passe deve ter pelo menos 8 caracteres");
			return;
		}

		setLoading(true);
		try {
			await completeNewPassword(password);
			navigate("/admin");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao alterar palavra-passe");
		}
		setLoading(false);
	}

	return (
		<div className="flex min-h-screen items-center justify-center bg-bg-light">
			<div className="w-full max-w-sm rounded-xl border border-border bg-white p-8 shadow-sm">
				<div className="mb-6 text-center">
					<h1 className="font-heading text-xl font-semibold text-gray-800">
						Alterar palavra-passe
					</h1>
					<p className="mt-1 text-xs text-text-light">
						É necessário definir uma nova palavra-passe no primeiro acesso.
					</p>
				</div>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div>
						<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="new-password">
							Nova palavra-passe
						</label>
						<input
							id="new-password"
							type="password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							placeholder="••••••••"
							required
							minLength={8}
							className="form-input"
						/>
					</div>
					<div>
						<label
							className="mb-1 block text-sm font-medium text-gray-800"
							htmlFor="confirm-password"
						>
							Confirmar palavra-passe
						</label>
						<input
							id="confirm-password"
							type="password"
							value={confirmPassword}
							onChange={(e) => setConfirmPassword(e.target.value)}
							placeholder="••••••••"
							required
							minLength={8}
							className="form-input"
						/>
					</div>

					{error && (
						<div className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-700">
							{error}
						</div>
					)}

					<button
						type="submit"
						disabled={loading}
						className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-50"
					>
						{loading ? "A guardar..." : "Definir palavra-passe"}
					</button>
				</form>
			</div>
		</div>
	);
}
