#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { AuthStack } from "../lib/auth-stack";
import { BackendStack } from "../lib/backend-stack";
import { BudgetStack } from "../lib/budget-stack";
import { CicdStack } from "../lib/cicd-stack";
import { AWS_ACCOUNT, env } from "../lib/config";
import { DatabaseStack } from "../lib/database-stack";
import { FrontendStack } from "../lib/frontend-stack";
import { NetworkStack } from "../lib/network-stack";
import { SecurityStack } from "../lib/security-stack";
import { StorageStack } from "../lib/storage-stack";

const app = new cdk.App();

// Safety guard: fail fast if deploying to the wrong account
const currentAccount = process.env.CDK_DEFAULT_ACCOUNT;
if (currentAccount && currentAccount !== AWS_ACCOUNT) {
	throw new Error(`Wrong AWS account! Expected ${AWS_ACCOUNT}, got ${currentAccount}. Check your AWS_PROFILE.`);
}

const network = new NetworkStack(app, "AdccaNetwork", { env });

// The SPA's public origin: the Cognito invitation link and the backend's CORS origin.
// Set once in cdk.json so CI and local deploys synthesize identically. It ends up in the
// EC2 user-data, so a deploy with a different value replaces the instance; change it in
// cdk.json when the site moves to adcca.pt.
const frontendUrl = app.node.tryGetContext("frontendUrl") as string | undefined;
if (!frontendUrl) {
	throw new Error("frontendUrl context is required (see cdk.json)");
}

// Optional overrides (cdk.json or -c): extra CORS origins and the SES sender/recipient.
const corsAllowedOrigins = (app.node.tryGetContext("corsAllowedOrigins") as string | undefined) ?? frontendUrl;
const emailSender = app.node.tryGetContext("emailSender") as string | undefined;
const emailContactRecipient = app.node.tryGetContext("emailContactRecipient") as string | undefined;

const auth = new AuthStack(app, "AdccaAuth", { env, frontendUrl });

const database = new DatabaseStack(app, "AdccaDatabase", {
	env,
	vpc: network.vpc,
	securityGroup: network.dbSecurityGroup,
});

const storage = new StorageStack(app, "AdccaStorage", { env, frontendUrl });

new BackendStack(app, "AdccaBackend", {
	env,
	vpc: network.vpc,
	dbInstance: database.dbInstance,
	dbSecurityGroup: network.dbSecurityGroup,
	userPool: auth.userPool,
	userPoolClient: auth.userPoolClient,
	documentsBucket: storage.documentsBucket,
	corsAllowedOrigins,
	emailSender,
	emailContactRecipient,
});

// The API origin the SPA calls; the frontend's CSP allows it.
const apiUrl = app.node.tryGetContext("apiUrl") as string | undefined;
if (!apiUrl) {
	throw new Error("apiUrl context is required (see cdk.json)");
}
const frontend = new FrontendStack(app, "AdccaFrontend", { env, apiUrl });

new BudgetStack(app, "AdccaBudget", { env });

new SecurityStack(app, "AdccaSecurity", { env });

// CI/CD: GitHub OIDC provider + deploy role. Override the OIDC subject prefix via:
// cdk deploy AdccaCicd -c githubSubjectPrefix=repo:owner@<id>/name@<id>
const githubSubjectPrefix = app.node.tryGetContext("githubSubjectPrefix") as string | undefined;
new CicdStack(app, "AdccaCicd", { env, githubSubjectPrefix, distribution: frontend.distribution });
