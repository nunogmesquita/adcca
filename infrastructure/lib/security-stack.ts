import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as accessanalyzer from "aws-cdk-lib/aws-accessanalyzer";
import * as cloudtrail from "aws-cdk-lib/aws-cloudtrail";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import * as logsDestinations from "aws-cdk-lib/aws-logs-destinations";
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
 * free, and IAM Access Analyzer's external-access analysis has no charge. Billed: the S3 storage
 * and PUTs for the trail's own log files, the documents bucket's read events ($0.10 per 100,000; a
 * few thousand a month), and the events' copy in CloudWatch Logs beyond its free 5 GB a month (they
 * are well under 1 GB).
 */
export class SecurityStack extends cdk.Stack {
	/** Emails the maintainer only. */
	public readonly alertsTopic: sns.Topic;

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

		// The same events once more, in a log group, only so the alerts below can read them as they
		// come: a week is plenty.
		const trailLogGroup = new logs.LogGroup(this, "TrailLogGroup", {
			logGroupName: "/adcca/account-activity",
			retention: logs.RetentionDays.ONE_WEEK,
			removalPolicy: cdk.RemovalPolicy.DESTROY,
		});

		// Management events (the free copy), plus who read a document: citizen cards and medical exams
		// sit in the documents bucket, and a read of one is otherwise not recorded anywhere. Other data
		// events are billed and stay off.
		const trail = new cloudtrail.Trail(this, "Trail", {
			trailName: "adcca-management-events",
			bucket: trailBucket,
			sendToCloudWatchLogs: true,
			cloudWatchLogGroup: trailLogGroup,
			isMultiRegionTrail: true,
			includeGlobalServiceEvents: true,
			managementEvents: cloudtrail.ReadWriteType.ALL,
			enableFileValidation: true,
		});
		trail.addS3EventSelector(
			[{ bucket: s3.Bucket.fromBucketName(this, "DocumentsBucket", documentsBucketName(this.account)) }],
			{ readWriteType: cloudtrail.ReadWriteType.READ_ONLY, includeManagementEvents: false },
		);

		// Where everything below notifies: the maintainer only (SSM parameter created by hand, shared with
		// the backend alarms), not the association's inbox. The subscription has to be confirmed once
		// from the maintainer's inbox.
		this.alertsTopic = new sns.Topic(this, "SecurityAlertsTopic", { displayName: "ADCCA security alerts" });
		this.alertsTopic.addSubscription(
			new snsSubscriptions.EmailSubscription(ssm.StringParameter.valueForStringParameter(this, "/adcca/alert-email")),
		);

		// Emails failed console sign-ins, any use of root, and changes to users, keys, permissions, the
		// trail or the locked copies that no deploy made. It reads the trail because that covers every
		// region: AWS records changes to users and permissions, and root's sign-ins, in us-east-1 only,
		// where an EventBridge rule in this region never sees them. The filter is only a first sieve, so
		// the function is not started for every event; what is emailed is decided, and tested, in
		// lambda/account-alerts.
		const accountAlerts = new lambda.Function(this, "AccountAlerts", {
			functionName: "adcca-account-alerts",
			description: "Emails failed sign-ins, root use and account changes no deploy made",
			runtime: lambda.Runtime.PYTHON_3_12,
			architecture: lambda.Architecture.ARM_64,
			handler: "index.handler",
			code: lambda.Code.fromAsset(path.join(import.meta.dirname, "..", "lambda", "account-alerts"), {
				exclude: ["test_*.py", "__pycache__"],
			}),
			memorySize: 128,
			timeout: cdk.Duration.seconds(30),
			environment: { TOPIC_ARN: this.alertsTopic.topicArn },
			logGroup: new logs.LogGroup(this, "AccountAlertsLogGroup", {
				retention: logs.RetentionDays.TWO_WEEKS,
				removalPolicy: cdk.RemovalPolicy.DESTROY,
			}),
		});
		this.alertsTopic.grantPublish(accountAlerts);
		const changed = ["iam", "cloudtrail", "backup"].map((service) => `($.eventSource = "${service}.amazonaws.com")`);
		new logs.SubscriptionFilter(this, "TrailToAccountAlerts", {
			logGroup: trailLogGroup,
			destination: new logsDestinations.LambdaDestination(accountAlerts),
			filterName: "account-alerts",
			filterPattern: logs.FilterPattern.literal(
				`{ ($.userIdentity.type = "Root") || ($.eventName = "ConsoleLogin") || (($.readOnly IS FALSE) && (${changed.join(" || ")})) }`,
			),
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
			targets: [new targets.SnsTopic(this.alertsTopic)],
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
