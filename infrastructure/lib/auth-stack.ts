import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import type { Construct } from "constructs";

export class AuthStack extends cdk.Stack {
	public readonly userPool: cognito.UserPool;
	public readonly userPoolClient: cognito.UserPoolClient;

	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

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
			userInvitation: {
				emailSubject: "ADCCA - A sua conta foi criada",
				emailBody:
					"Olá {username},\n\nFoi criada uma conta na plataforma da ADCCA.\n\nA sua palavra-passe temporária é: {####}\n\nAceda a https://adcca.pt/login para entrar e definir uma nova palavra-passe.\n\nObrigado,\nADCCA",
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
