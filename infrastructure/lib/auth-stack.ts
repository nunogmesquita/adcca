import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import type { Construct } from "constructs";

export interface AuthStackProps extends cdk.StackProps {
	/** Base URL of the SPA (cdk.json `frontendUrl`), used in the Cognito invitation login link. */
	frontendUrl: string;
}

export class AuthStack extends cdk.Stack {
	public readonly userPool: cognito.UserPool;
	public readonly userPoolClient: cognito.UserPoolClient;

	constructor(scope: Construct, id: string, props: AuthStackProps) {
		super(scope, id, props);

		const loginUrl = `${props.frontendUrl.replace(/\/$/, "")}/login`;
		// Sets the pool policy and is quoted in the invitation, which has no placeholder for it.
		const tempPasswordValidityDays = 7;

		// Cognito User Pool
		this.userPool = new cognito.UserPool(this, "UserPool", {
			userPoolName: "adcca-users",
			selfSignUpEnabled: false, // Invite-only: admins and coaches
			signInAliases: {
				email: true,
			},
			autoVerify: {
				email: true,
			},
			standardAttributes: {
				email: {
					required: true,
					mutable: true,
				},
				givenName: {
					required: true,
					mutable: true,
				},
				familyName: {
					required: true,
					mutable: true,
				},
			},
			// Length over composition (NIST SP 800-63B). Existing passwords keep working; the new
			// minimum applies on the next change. Mirrored by the SPA's PASSWORD_MIN_LENGTH.
			passwordPolicy: {
				minLength: 12,
				requireLowercase: true,
				requireUppercase: true,
				requireDigits: true,
				requireSymbols: false,
				tempPasswordValidity: cdk.Duration.days(tempPasswordValidityDays),
			},
			accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			// RETAIN covers stack deletion; this also blocks deleting the pool by hand or by a
			// replacement, which would lose every admin and coach account.
			deletionProtection: true,
			// Send through SES rather than COGNITO_DEFAULT, which is hard-capped at
			// 50 emails/day — too few for bulk parent invitations at season start.
			// info@adcca.pt is a verified SES identity in this region.
			email: cognito.UserPoolEmail.withSES({
				fromEmail: "info@adcca.pt",
				fromName: "ADCCA",
				sesRegion: this.region,
			}),
			// The code Cognito emails for "Esqueceu-se da palavra-passe?" (ForgotPassword). Without this it
			// would be Cognito's English default. Cognito rejects a body without {####}; the code lasts 1 h.
			userVerification: {
				emailStyle: cognito.VerificationEmailStyle.CODE,
				emailSubject: "ADCCA - Recuperar palavra-passe",
				emailBody: [
					"<p>Olá,</p>",
					"<p>Recebemos um pedido para recuperar a palavra-passe da sua conta ADCCA.</p>",
					"<p>Código de verificação: <strong>{####}</strong></p>",
					"<p>O código é válido durante 1 hora. Introduza-o na página de recuperação de palavra-passe, juntamente com a nova palavra-passe.</p>",
					"<p>Se não pediu esta recuperação, ignore este email: a sua palavra-passe não foi alterada.</p>",
					"<p>Obrigado,<br>ADCCA</p>",
				].join("\n"),
			},
			userInvitation: {
				emailSubject: "ADCCA - A sua conta foi criada",
				// Cognito sends this as HTML, so newlines collapse — use markup for paragraphs.
				// Cognito rejects an invitation body without both {username} and {####}.
				// {username} is the email address, so it's shown as the login, not in the greeting.
				emailBody: [
					"<p>Olá,</p>",
					"<p>Foi criada uma conta para si na plataforma da ADCCA (administração e área do treinador).</p>",
					"<p>Utilizador: <strong>{username}</strong><br>",
					"Palavra-passe temporária: <strong>{####}</strong></p>",
					`<p>Aceda a <a href="${loginUrl}">${loginUrl}</a> para entrar. Vai definir uma nova palavra-passe (com pelo menos 12 caracteres) e, no caso dos treinadores, completar o seu perfil.</p>`,
					`<p>A palavra-passe temporária é válida durante ${tempPasswordValidityDays} dias. Após esse prazo, terá de pedir um novo convite à ADCCA.</p>`,
					"<p>Obrigado,<br>ADCCA</p>",
				].join("\n"),
			},
		});

		// App Client (for React SPA - no client secret)
		this.userPoolClient = this.userPool.addClient("WebAppClient", {
			userPoolClientName: "adcca-web",
			// SRP only: the SPA signs in with amazon-cognito-identity-js's default SRP flow, so the
			// USER_PASSWORD_AUTH flow (which sends the plaintext password to Cognito) stays off.
			authFlows: {
				userSrp: true,
			},
			preventUserExistenceErrors: true,
			accessTokenValidity: cdk.Duration.hours(1),
			idTokenValidity: cdk.Duration.hours(1),
			// Absolute session cap: the refresh token does not slide with use, so a session ends 12h after
			// sign-in whatever the activity. The SPA adds a 30-min idle logout on top (useIdleLogout).
			refreshTokenValidity: cdk.Duration.hours(12),
			// Lets the SPA revoke the refresh token on sign-out (RevokeToken), not just forget it locally.
			enableTokenRevocation: true,
		});

		// Groups
		new cognito.CfnUserPoolGroup(this, "AdminGroup", {
			userPoolId: this.userPool.userPoolId,
			groupName: "ADMIN",
			description: "Administrators - full access to manage activities, enrollments, etc.",
		});

		new cognito.CfnUserPoolGroup(this, "CoachGroup", {
			userPoolId: this.userPool.userPoolId,
			groupName: "COACH",
			description: "Coaches - manage their assigned teams (squad, clinical status, competitions)",
		});

		// Outputs
		new cdk.CfnOutput(this, "UserPoolId", {
			value: this.userPool.userPoolId,
			description: "Cognito User Pool ID",
		});

		new cdk.CfnOutput(this, "UserPoolClientId", {
			value: this.userPoolClient.userPoolClientId,
			description: "Cognito App Client ID (for React frontend)",
		});
	}
}
