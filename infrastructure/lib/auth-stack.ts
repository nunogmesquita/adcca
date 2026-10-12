import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import type {Construct} from "constructs";

export interface AuthStackProps extends cdk.StackProps {
	/**
	 * Base URL of the frontend where users log in (e.g. the CloudFront
	 * distribution URL for the MVP, or https://adcca.pt once the domain is cut over).
	 * Used in the Cognito invitation email login link.
	 */
	frontendUrl?: string;
}

export class AuthStack extends cdk.Stack {
	public readonly userPool: cognito.UserPool;
	public readonly userPoolClient: cognito.UserPoolClient;

	constructor(scope: Construct, id: string, props?: AuthStackProps) {
		super(scope, id, props);

		// Frontend login URL for the invitation email. Defaults to the production
		// domain; overridden with the CloudFront URL during the MVP (no custom domain yet).
		const frontendUrl = props?.frontendUrl ?? "https://adcca.pt";
		const loginUrl = `${frontendUrl.replace(/\/$/, "")}/login`;

		// Cognito User Pool
		this.userPool = new cognito.UserPool(this, "UserPool", {
			userPoolName: "adcca-users",
			selfSignUpEnabled: false, // Invite-only for admins; parents created programmatically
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
			passwordPolicy: {
				minLength: 8,
				requireLowercase: true,
				requireUppercase: true,
				requireDigits: true,
				requireSymbols: false,
			},
			accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			// Send through SES rather than COGNITO_DEFAULT, which is hard-capped at
			// 50 emails/day — too few for bulk parent invitations at season start.
			// info@adcca.pt is a verified SES identity in this region.
			email: cognito.UserPoolEmail.withSES({
				fromEmail: "info@adcca.pt",
				fromName: "ADCCA",
				sesRegion: "eu-west-1",
			}),
			userInvitation: {
				emailSubject: "ADCCA - A sua conta foi criada",
				// Cognito sends this as HTML, so newlines collapse — use markup for paragraphs.
				// Cognito rejects an invitation body without both {username} and {####}.
				// {username} is the email address, so it's shown as the login, not in the greeting.
				emailBody: [
					"<p>Olá,</p>",
					"<p>Foi criada uma conta na plataforma da ADCCA.</p>",
					"<p>Utilizador: <strong>{username}</strong><br>",
					"Palavra-passe temporária: <strong>{####}</strong></p>",
					`<p>Aceda a <a href="${loginUrl}">${loginUrl}</a> para entrar e definir uma nova palavra-passe.</p>`,
					"<p>Obrigado,<br>ADCCA</p>",
				].join("\n"),
			},
		});

		// App Client (for React SPA - no client secret)
		this.userPoolClient = this.userPool.addClient("WebAppClient", {
			userPoolClientName: "adcca-web",
			authFlows: {
				userPassword: true,
				userSrp: true,
			},
			preventUserExistenceErrors: true,
			accessTokenValidity: cdk.Duration.hours(1),
			idTokenValidity: cdk.Duration.hours(1),
			refreshTokenValidity: cdk.Duration.days(30),
		});

		// Groups
		new cognito.CfnUserPoolGroup(this, "AdminGroup", {
			userPoolId: this.userPool.userPoolId,
			groupName: "ADMIN",
			description: "Administrators - full access to manage activities, enrollments, etc.",
		});

		new cognito.CfnUserPoolGroup(this, "ParentGroup", {
			userPoolId: this.userPool.userPoolId,
			groupName: "PARENT",
			description: "Parents - read access to their own enrollments and payments",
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

		new cdk.CfnOutput(this, "CognitoIssuerUrl", {
			value: `https://cognito-idp.${this.region}.amazonaws.com/${this.userPool.userPoolId}`,
			description: "Cognito Issuer URL (for backend JWT validation)",
		});
	}
}
