import type React from "react";
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { getParentVerificationToken } from "@/api/parentVerification";
import { recordActivity } from "@/auth/idleSession";
import {
	LOGOUT_REASON_PARAM,
	parseLogoutReason,
	RETURN_TO_PARAM,
	safeReturnPath,
} from "@/auth/logoutReason.ts";
import { BoloRei, EggHunt, FestiveBackdrop, FestiveCrest, SnowCap } from "@/components/festive";
import { ChoiceCards } from "@/components/form";
import { Alert, Button, Crest, ICONS, Icon } from "@/components/ui";
import { ParentVerificationGate } from "@/features/enrollment/components/ParentVerificationGate";
import { useFestivity } from "@/hooks/useFestivity";
import { t } from "@/i18n";
import { useAuth } from "../../auth/AuthContext";

/** `/login?perfil=encarregado` opens the parent option, as the portal and its emails link it. */
export const PARENT_LOGIN_PARAM = "perfil";
export const PARENT_LOGIN_VALUE = "encarregado";
/** Set when the portal sends a parent back because the session ended. */
export const PORTAL_ENDED_PARAM = "sessao";
export const PORTAL_NO_FAMILY_VALUE = "sem-inscricoes";
/** Set when the forgotten-password page sends staff back after a successful reset. */
export const PASSWORD_RESET_PARAM = "palavra-passe";
export const PASSWORD_RESET_VALUE = "alterada";

type Who = "parent" | "staff";

export function LoginPage() {
	const { user, login } = useAuth();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const logoutReason = parseLogoutReason(searchParams.get(LOGOUT_REASON_PARAM));
	const portalEndedReason = searchParams.get(PORTAL_ENDED_PARAM);
	const portalEnded = portalEndedReason !== null;
	const portalNoFamily = portalEndedReason === PORTAL_NO_FAMILY_VALUE;
	const passwordChanged = searchParams.get(PASSWORD_RESET_PARAM) === PASSWORD_RESET_VALUE;
	const [who, setWho] = useState<Who>(
		searchParams.get(PARENT_LOGIN_PARAM) === PARENT_LOGIN_VALUE || portalEnded ? "parent" : "staff",
	);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const festivity = useFestivity();
	const night = festivity === "natal";

	if (who === "parent" && getParentVerificationToken())
		return <Navigate to="/encarregado" replace />;

	if (user) {
		const back = safeReturnPath(searchParams.get(RETURN_TO_PARAM));
		const allowed = back && (user.isAdmin || back.startsWith("/treinador"));
		if (allowed) return <Navigate to={back} replace />;
		if (user.isAdmin) return <Navigate to="/admin" replace />;
		if (user.isCoach) return <Navigate to="/treinador" replace />;
		return <Navigate to="/" replace />;
	}

	async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setError(null);
		setLoading(true);

		const result = await login(email, password);

		if (result.status === "SUCCESS") {
			// Re-render will trigger the Navigate redirect above based on role
		} else if (result.status === "NEW_PASSWORD_REQUIRED") {
			navigate("/alterar-password");
		} else {
			setError(result.message);
		}

		setLoading(false);
	}

	return (
		<div
			className={`relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-12 ${night ? "" : "bg-surface-dim"}`}
		>
			{night && <FestiveBackdrop />}
			<div className="relative w-full max-w-md">
				<Link
					to="/"
					className={`mb-2 inline-flex min-h-11 items-center gap-1 text-xs font-medium transition ${night ? "text-white/80 hover:text-white" : "text-text-muted hover:text-primary"}`}
				>
					<Icon name={ICONS.back} size={16} />
					{t("common.back")}
				</Link>
				<div className="relative border border-outline bg-surface p-8">
					{night && (
						<SnowCap className="pointer-events-none absolute -top-[15px] -left-2 h-[30px] w-[calc(100%+1rem)]" />
					)}
					<div className="mb-6 text-center">
						<FestiveCrest festivity={festivity} size={64} playful>
							<Crest className="mx-auto h-16 w-auto" size={64} />
						</FestiveCrest>
						<h1 className="text-headline-lg mt-4 text-on-surface">{t("auth.login.title")}</h1>
						<p className="mt-1 text-xs text-text-muted">
							{festivity ? t(`festive.${festivity}.clubLine`) : t("auth.login.subtitle")}
						</p>
					</div>

					<ChoiceCards
						name="who"
						className="mb-6"
						value={who}
						onChange={setWho}
						options={[
							{
								value: "parent",
								label: t("auth.login.parentOption"),
								description: t("auth.login.parentHint"),
							},
							{
								value: "staff",
								label: t("auth.login.staffOption"),
								description: t("auth.login.staffHint"),
							},
						]}
					/>

					{who === "parent" ? (
						<div className="space-y-4">
							{portalEnded && (
								<Alert tone="warning">
									{portalNoFamily
										? t("auth.login.portalNoFamily")
										: t("auth.login.portalSessionEnded")}
								</Alert>
							)}
							<ParentVerificationGate
								loadAthletes={false}
								onVerified={() => {
									// A fresh sign-in starts the idle clock again, as the staff sign-in does.
									recordActivity(Date.now());
									navigate("/encarregado", { replace: true });
								}}
							/>
							<p className="text-xs text-text-muted">
								{t("auth.login.noEnrollmentYet")}{" "}
								<Link to="/inscricoes" className="font-medium text-primary hover:underline">
									{t("auth.login.newEnrollment")}
								</Link>
								. {t("auth.login.portalFromFirstEnrollment")}
							</p>
						</div>
					) : (
						<form onSubmit={handleSubmit} className="space-y-4">
							<div>
								<label className="text-label mb-1 block text-on-surface-variant" htmlFor="email">
									{t("auth.login.emailLabel")}
								</label>
								<input
									id="email"
									type="email"
									value={email}
									onChange={(e) => setEmail(e.target.value)}
									placeholder={t("auth.login.emailPlaceholder")}
									required
									className="form-input"
								/>
							</div>
							<div>
								<label className="text-label mb-1 block text-on-surface-variant" htmlFor="password">
									{t("auth.login.passwordLabel")}
								</label>
								<input
									id="password"
									type="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									placeholder="••••••••"
									required
									className="form-input"
								/>
							</div>

							<div className="-mt-4 text-right">
								<Link
									to="/recuperar-password"
									state={{ email }}
									className="inline-flex min-h-11 items-center text-xs font-medium text-primary hover:underline"
								>
									{t("auth.login.forgotPassword")}
								</Link>
							</div>

							{passwordChanged && !error && (
								<Alert tone="success">{t("auth.login.passwordChanged")}</Alert>
							)}

							{logoutReason && !error && (
								<Alert tone="warning">
									{logoutReason === "inatividade"
										? t("auth.login.idleLogout")
										: t("common.sessionExpired")}
								</Alert>
							)}

							{error && <Alert>{error}</Alert>}

							<Button
								type="submit"
								loading={loading}
								loadingText={t("auth.login.submitting")}
								className="w-full"
							>
								{t("auth.login.submitBtn")}
							</Button>
						</form>
					)}
				</div>

				{/* After the form in the page, so Tab reaches the sign-in fields first. */}
				{night && (
					<BoloRei
						className="absolute -right-3 -bottom-8 h-16 w-16 sm:-right-14 sm:-bottom-10 sm:h-24 sm:w-24"
						statusClassName="mt-4 mr-14 min-h-7 sm:mr-12"
						messageClassName="bg-navy-panel border border-white/15 px-4 py-3 text-sm text-white"
					/>
				)}
				{festivity === "pascoa" && <EggHunt />}
			</div>
		</div>
	);
}
