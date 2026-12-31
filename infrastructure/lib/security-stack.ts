import * as cdk from "aws-cdk-lib";
import * as accessanalyzer from "aws-cdk-lib/aws-accessanalyzer";
import * as cloudtrail from "aws-cdk-lib/aws-cloudtrail";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sns from "aws-cdk-lib/aws-sns";
import * as snsSubscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";
import { documentsBucketName } from "./storage-stack.ts";

/**
 * Account-level audit trail and security alerts.
 *
 * Everything here is free or costs cents: the first copy of management events on a trail is
 * free, EventBridge ingests AWS management events for free, and IAM Access Analyzer's
 * external-access analysis has no charge. Billed: the S3 storage and PUTs for the trail's own log
 * files, and the documents bucket's read events ($0.10 per 100,000; a few thousand a month).
 */
export class SecurityStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

		// Citizen-card and medical-exam handling makes "who changed what in the account" worth a
		// year of history; the console's Event History only keeps 90 days.
		const trailBucket = new s3.Bucket(this, "TrailBucket", {
			bucketName: `adcca-cloudtrail-${this.account}`,
			blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
			encryption: s3.BucketEncryption.S3_MANAGED,
			enforceSSL: true,
			// Audit evidence must survive a stack deletion.
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			lifecycleRules: [{ id: "expire-after-a-year", expiration: cdk.Duration.days(365), enabled: true }],
		});

		// Management events (the free copy), plus who read a document: citizen cards and medical exams
		// sit in the documents bucket, and a read of one is otherwise not recorded anywhere. Other data
		// events and CloudWatch Logs delivery are billed and stay off.
		const trail = new cloudtrail.Trail(this, "Trail", {
			trailName: "adcca-management-events",
			bucket: trailBucket,
			isMultiRegionTrail: true,
			includeGlobalServiceEvents: true,
			managementEvents: cloudtrail.ReadWriteType.ALL,
			enableFileValidation: true,
		});
		trail.addS3EventSelector(
			[{ bucket: s3.Bucket.fromBucketName(this, "DocumentsBucket", documentsBucketName(this.account)) }],
			{ readWriteType: cloudtrail.ReadWriteType.READ_ONLY, includeManagementEvents: false },
		);

		// Where the rules below notify: the maintainer only (SSM parameter created by hand, shared with
		// the backend alarms), not the association's inbox. The subscription has to be confirmed once
		// from the maintainer's inbox.
		const alertsTopic = new sns.Topic(this, "SecurityAlertsTopic", { displayName: "ADCCA security alerts" });
		alertsTopic.addSubscription(
			new snsSubscriptions.EmailSubscription(ssm.StringParameter.valueForStringParameter(this, "/adcca/alert-email")),
		);
		const notify = new targets.SnsTopic(alertsTopic);

		// IAM changes made by a person or by the app, not by CloudFormation: every deploy creates and
		// updates roles and policies, and alerting on those would train everyone to ignore the email.
		// `invokedBy` is absent for console and CLI calls, hence the $or.
		new events.Rule(this, "IamChangeRule", {
			ruleName: "adcca-iam-changes",
			description: "IAM users, roles, policies or access keys changed outside CloudFormation",
			eventPattern: {
				source: ["aws.iam"],
				detailType: ["AWS API Call via CloudTrail"],
				detail: {
					eventName: [
						{ prefix: "Create" },
						{ prefix: "Delete" },
						{ prefix: "Attach" },
						{ prefix: "Detach" },
						{ prefix: "Put" },
						{ prefix: "Update" },
					],
					$or: [
						{ userIdentity: { invokedBy: [{ exists: false }] } },
						{ userIdentity: { invokedBy: [{ "anything-but": "cloudformation.amazonaws.com" }] } },
					],
				},
			},
			targets: [notify],
		});

		// Any call made with the root account's credentials. Nothing in ADCCA should ever use root
		// (the billing console is the one legitimate reason, and that is worth knowing about too).
		// This rule only sees events in this region; see the note on console sign-ins in docs/production.md.
		new events.Rule(this, "RootActivityRule", {
			ruleName: "adcca-root-activity",
			description: "The AWS account root user was used",
			eventPattern: {
				detailType: ["AWS API Call via CloudTrail", "AWS Console Sign In via CloudTrail"],
				detail: { userIdentity: { type: ["Root"] } },
			},
			targets: [notify],
		});

		// ECR scans every pushed image (see BackendStack). Nobody reads the scan results, so surface
		// the one case that needs action: a CRITICAL vulnerability.
		new events.Rule(this, "EcrCriticalFindingRule", {
			ruleName: "adcca-ecr-critical-finding",
			description: "A pushed backend image has a CRITICAL vulnerability",
			eventPattern: {
				source: ["aws.ecr"],
				detailType: ["ECR Image Scan"],
				detail: { "finding-severity-counts": { CRITICAL: [{ exists: true }] } },
			},
			targets: [notify],
		});

		// Flags S3 buckets, IAM roles and similar resources shared outside this account (the
		// documents bucket holds citizen cards). External-access analysis has no charge; the
		// unused-access analyzer does, so it is not enabled. Findings are read in the console.
		new accessanalyzer.CfnAnalyzer(this, "ExternalAccessAnalyzer", {
			analyzerName: "adcca-external-access",
			type: "ACCOUNT",
		});
	}
}
