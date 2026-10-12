#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import {AuthStack} from "../lib/auth-stack";
import {BackendStack} from "../lib/backend-stack";
import {BudgetStack} from "../lib/budget-stack";
import {CicdStack} from "../lib/cicd-stack";
import {AWS_ACCOUNT, env} from "../lib/config";
import {DatabaseStack} from "../lib/database-stack";
import {FrontendStack} from "../lib/frontend-stack";
import {NetworkStack} from "../lib/network-stack";
import {StorageStack} from "../lib/storage-stack";

const app = new cdk.App();

// Safety guard: fail fast if deploying to the wrong account
const currentAccount = process.env.CDK_DEFAULT_ACCOUNT;
if (currentAccount && currentAccount !== AWS_ACCOUNT) {
	throw new Error(`Wrong AWS account! Expected ${AWS_ACCOUNT}, got ${currentAccount}. Check your AWS_PROFILE.`);
}

const network = new NetworkStack(app, "AdccaNetwork", { env });

// Frontend base URL for the Cognito invitation email login link.
// During the MVP this is the CloudFront distribution URL (no custom domain yet);
// override via: cdk deploy -c frontendUrl=https://dxxxx.cloudfront.net
const frontendUrl = app.node.tryGetContext("frontendUrl") as string | undefined;

// Backend CORS + SES configuration (MVP-friendly, no adcca.pt dependency).
// - corsAllowedOrigins defaults to the frontend URL (the SPA origin the API must allow).
// - emailSender/emailContactRecipient should be SES-verified addresses while in sandbox.
// Override via: cdk deploy -c corsAllowedOrigins=... -c emailSender=... -c emailContactRecipient=...
const corsAllowedOrigins = (app.node.tryGetContext("corsAllowedOrigins") as string | undefined) ?? frontendUrl;
const emailSender = app.node.tryGetContext("emailSender") as string | undefined;
const emailContactRecipient = app.node.tryGetContext("emailContactRecipient") as string | undefined;

const auth = new AuthStack(app, "AdccaAuth", { env, frontendUrl });

const database = new DatabaseStack(app, "AdccaDatabase", {
	env,
	vpc: network.vpc,
	securityGroup: network.dbSecurityGroup,
});

const storage = new StorageStack(app, "AdccaStorage", { env });

new BackendStack(app, "AdccaBackend", {
	env,
	vpc: network.vpc,
	dbInstance: database.dbInstance,
	dbSecurityGroup: network.dbSecurityGroup,
	userPool: auth.userPool,
	documentsBucket: storage.documentsBucket,
	corsAllowedOrigins,
	emailSender,
	emailContactRecipient,
});

new FrontendStack(app, "AdccaFrontend", { env });

new BudgetStack(app, "AdccaBudget", { env });

// CI/CD: GitHub OIDC provider + deploy role. Override the OIDC subject prefix via:
// cdk deploy AdccaCicd -c githubSubjectPrefix=repo:owner@<id>/name@<id>
const githubSubjectPrefix = app.node.tryGetContext("githubSubjectPrefix") as string | undefined;
new CicdStack(app, "AdccaCicd", { env, githubSubjectPrefix });
