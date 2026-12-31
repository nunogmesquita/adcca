import * as fs from "node:fs";
import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cloudwatchActions from "aws-cdk-lib/aws-cloudwatch-actions";
import type * as cognito from "aws-cdk-lib/aws-cognito";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import * as logsDestinations from "aws-cdk-lib/aws-logs-destinations";
import type * as rds from "aws-cdk-lib/aws-rds";
import type * as s3 from "aws-cdk-lib/aws-s3";
import * as scheduler from "aws-cdk-lib/aws-scheduler";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as sns from "aws-cdk-lib/aws-sns";
import * as snsSubscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";

export interface BackendStackProps extends cdk.StackProps {
	vpc: ec2.Vpc;
	dbInstance: rds.DatabaseInstance;
	dbSecurityGroup: ec2.SecurityGroup;
	userPool: cognito.UserPool;
	/** The SPA's app client; the backend rejects tokens issued to any other client. */
	userPoolClient: cognito.UserPoolClient;
	documentsBucket: s3.Bucket;
	/** The SPA origin, the only one the backend's CORS config allows. */
	frontendUrl: string;
	/** The API's public origin (cdk.json `apiUrl`): the only host the proxy answers to. */
	apiUrl: string;
}

/** Sends the emails and receives the contact form: a real, SES-verified mailbox (noreply@adcca.pt does not exist). */
const CLUB_EMAIL = "info@adcca.pt";

export class BackendStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props: BackendStackProps) {
		super(scope, id, props);

		// ECR repository for backend images.
		// - IMMUTABLE tags: each deploy pushes a unique git-SHA tag that can never
		//   be overwritten, so a given tag always maps to exactly one image.
		// - Scan on push: surface CVEs in pushed images.
		const repository = new ecr.Repository(this, "BackendRepo", {
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			imageTagMutability: ecr.TagMutability.IMMUTABLE,
			imageScanOnPush: true,
			lifecycleRules: [
				{
					maxImageCount: 5,
					description: "Keep last 5 images (enough to roll back a few deploys)",
				},
			],
		});

		// Image tag to run, provided by the deploy pipeline via SSM.
		// The CD workflow pushes a git-SHA-tagged image and writes the tag here;
		// the instance's refresh script reads this parameter at RUNTIME to run an
		// exact, immutable image instead of a mutable ":latest".
		//
		// Bootstrap note: the parameter must exist before the instance first boots
		// (the refresh script reads it at runtime). The deploy runbook seeds it —
		// e.g. `aws ssm put-parameter --name /adcca/backend/image-tag --type String
		// --value latest`. It is NOT needed at synth/deploy time.
		const imageTagParameter = ssm.StringParameter.fromStringParameterName(
			this,
			"BackendImageTag",
			"/adcca/backend/image-tag",
		);

		// Security group for EC2 instance.
		// The API is served through Cloudflare (api.adcca.pt is proxied), so only Cloudflare's
		// edge reaches Caddy on :80. Without this, anyone could bypass Cloudflare via the
		// Elastic IP and also spoof the CF-Connecting-IP header the backend rate limiter keys on.
		// Ranges: https://www.cloudflare.com/ips-v4 (fetched 2026-10-13). If api.adcca.pt is
		// switched to DNS-only for Caddy's own TLS, open 80/443 to the world instead.
		const ec2SecurityGroup = new ec2.SecurityGroup(this, "Ec2SecurityGroup", {
			vpc: props.vpc,
			// Unchanged on purpose: a new description would replace the security group.
			description: "Allow HTTP/HTTPS traffic to backend EC2",
			allowAllOutbound: true,
		});
		for (const cidr of CLOUDFLARE_IPV4_RANGES) {
			ec2SecurityGroup.addIngressRule(ec2.Peer.ipv4(cidr), ec2.Port.tcp(80), "HTTP from Cloudflare");
		}

		// Only the backend instance's security group reaches PostgreSQL, not the whole VPC. The rule is
		// a standalone resource in this stack: dbSecurityGroup.addIngressRule(ec2SecurityGroup) would
		// put it inline in the network stack's group, which then references this stack (a cycle).
		// Here the reference only runs network -> backend, like the VPC itself.
		new ec2.CfnSecurityGroupIngress(this, "DbIngressFromBackend", {
			groupId: props.dbSecurityGroup.securityGroupId,
			sourceSecurityGroupId: ec2SecurityGroup.securityGroupId,
			ipProtocol: "tcp",
			fromPort: 5432,
			toPort: 5432,
			description: "PostgreSQL from the backend instance",
		});

		// IAM role for EC2 instance
		const instanceRole = new iam.Role(this, "Ec2InstanceRole", {
			assumedBy: new iam.ServicePrincipal("ec2.amazonaws.com"),
			managedPolicies: [iam.ManagedPolicy.fromAwsManagedPolicyName("AmazonSSMManagedInstanceCore")],
		});

		// ECR pull permissions
		repository.grantPull(instanceRole);

		// Secrets Manager read (for DB credentials)
		// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
		props.dbInstance.secret!.grantRead(instanceRole);

		// Cognito permissions (admin invitations and coach accounts)
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				// Must stay in sync with the admin SDK calls in CognitoService.kt.
				// AdminDisableUser/AdminEnableUser back account deactivation and re-activation;
				// ListUsers/ListUsersInGroup/AdminListGroupsForUser/AdminRemoveUserFromGroup back
				// the users page.
				// CognitoService rethrows on failure, so a missing grant surfaces as a 500.
				actions: [
					"cognito-idp:AdminCreateUser",
					"cognito-idp:AdminAddUserToGroup",
					"cognito-idp:AdminRemoveUserFromGroup",
					"cognito-idp:AdminListGroupsForUser",
					"cognito-idp:AdminGetUser",
					"cognito-idp:AdminDisableUser",
					"cognito-idp:AdminEnableUser",
					"cognito-idp:ListUsers",
					"cognito-idp:ListUsersInGroup",
				],
				resources: [props.userPool.userPoolArn],
			}),
		);

		// S3 documents bucket permissions
		props.documentsBucket.grantReadWrite(instanceRole);

		// Application secrets generated by AWS, never committed. otpJwtSecret signs the
		// parent email-verification tokens; the backend refuses to start in prod without it.
		// RETAIN: rotating it only invalidates in-flight 20-minute tokens, but deleting the
		// stack should not silently drop it.
		const appSecrets = new secretsmanager.Secret(this, "AppSecrets", {
			secretName: "adcca/app-secrets",
			description: "ADCCA backend application secrets (OTP token signing key)",
			generateSecretString: {
				secretStringTemplate: JSON.stringify({}),
				generateStringKey: "otpJwtSecret",
				passwordLength: 64,
				excludePunctuation: true,
			},
			removalPolicy: cdk.RemovalPolicy.RETAIN,
		});
		appSecrets.grantRead(instanceRole);

		// SES sending. The backend sends every transactional email (OTP codes, receipts,
		// reminders) through SES v2 with the instance role, so it needs an explicit grant.
		// Both the address and its domain are listed so the grant keeps working once the
		// adcca.pt domain identity is verified.
		const senderDomain = CLUB_EMAIL.split("@")[1];
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				actions: ["ses:SendEmail", "ses:SendRawEmail"],
				resources: [
					`arn:aws:ses:${this.region}:${this.account}:identity/${CLUB_EMAIL}`,
					`arn:aws:ses:${this.region}:${this.account}:identity/${senderDomain}`,
				],
			}),
		);

		// Publish the disk metric (adcca-disk-metric.sh). PutMetricData cannot be scoped to a
		// resource, so the namespace condition is what keeps the grant narrow.
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				actions: ["cloudwatch:PutMetricData"],
				resources: ["*"],
				conditions: { StringEquals: { "cloudwatch:namespace": "Adcca/Host" } },
			}),
		);

		// ifthenpay keys and the on/off switch live in Parameter Store (SecureString, created by
		// hand), read by the refresh script with one GetParametersByPath. SecureStrings are
		// encrypted with the AWS-managed aws/ssm key, which the role may use via SSM.
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				actions: ["ssm:GetParametersByPath"],
				resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter/adcca/ifthenpay`],
			}),
		);
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				actions: ["ssm:GetParameter"],
				resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter/adcca/ifthenpay/*`],
			}),
		);

		// The address the admin bell's notifications are emailed to (created by hand).
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				actions: ["ssm:GetParameter"],
				resources: [`arn:aws:ssm:${this.region}:${this.account}:parameter/adcca/notification-email`],
			}),
		);

		// Allow the instance (boot + refresh script) to read the image tag parameter.
		imageTagParameter.grantRead(instanceRole);

		// CloudWatch Logs — log group for backend application logs
		const logGroup = new logs.LogGroup(this, "BackendLogGroup", {
			logGroupName: "/adcca/backend",
			// Long enough to answer "a parent says this happened last month"; the volume is a few MB.
			retention: logs.RetentionDays.THREE_MONTHS,
			// Kept if the stack or the group is ever replaced: the logs are the record of what happened.
			removalPolicy: cdk.RemovalPolicy.RETAIN,
		});

		// Where the alarms below notify, and the log notifier's ERROR emails and WARN digest: the
		// maintainer only (SSM parameter created by hand). The shared association inbox is not read
		// by the person who can act on an alarm, and these emails would be noise there. The
		// subscription has to be confirmed once from that inbox.
		const alarmTopic = new sns.Topic(this, "AlarmTopic", { displayName: "ADCCA backend alarms" });
		alarmTopic.addSubscription(
			new snsSubscriptions.EmailSubscription(ssm.StringParameter.valueForStringParameter(this, "/adcca/alert-email")),
		);
		// CDK numbers subscriptions in the order they are added. This one used to be the second, and a
		// new logical id would make CloudFormation replace it with an unconfirmed subscription (no
		// alarm emails until someone clicks a link), so the original id is kept.
		(alarmTopic.node.findChild("TokenSubscription:1").node.defaultChild as sns.CfnSubscription).overrideLogicalId(
			"AlarmTopicTokenSubscription2BA1DA226",
		);
		const notifyAlarmTopic = new cloudwatchActions.SnsAction(alarmTopic);

		// Email delivery failures are swallowed by the backend (a mail outage must not break
		// an enrollment), so they only surface through this metric. The marker is
		// EmailService.SEND_FAILED_MARKER.
		const emailFailureMetricFilter = logGroup.addMetricFilter("EmailSendFailures", {
			filterPattern: logs.FilterPattern.literal('"EMAIL_SEND_FAILED"'),
			metricNamespace: "Adcca/Backend",
			metricName: "EmailSendFailures",
			metricValue: "1",
			defaultValue: 0,
		});
		const emailFailureAlarm = new cloudwatch.Alarm(this, "EmailSendFailuresAlarm", {
			alarmName: "adcca-backend-email-send-failures",
			alarmDescription: "The backend failed to send at least one email (check /adcca/backend for EMAIL_SEND_FAILED)",
			metric: emailFailureMetricFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) }),
			threshold: 0,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			evaluationPeriods: 1,
			treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
		});
		emailFailureAlarm.addAlarmAction(notifyAlarmTopic);
		emailFailureAlarm.addOkAction(notifyAlarmTopic);

		// ERROR lines in the JSON log. Strict on purpose (one is enough): the volume is tiny, and a
		// line that is not really an error should be downgraded to WARN in the code, not tolerated.
		// The full lines are emailed separately by the log notifier; this alarm is the backstop that
		// works even if that Lambda is broken.
		const appErrorsFilter = logGroup.addMetricFilter("AppErrors", {
			filterPattern: logs.FilterPattern.literal('{ $.level = "ERROR" }'),
			metricNamespace: "Adcca/Backend",
			metricName: "AppErrors",
			metricValue: "1",
			defaultValue: 0,
		});
		const appErrorsAlarm = new cloudwatch.Alarm(this, "AppErrorsAlarm", {
			alarmName: "adcca-backend-errors",
			alarmDescription: "The backend logged at least one ERROR (search level=ERROR in /adcca/backend)",
			metric: appErrorsFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) }),
			threshold: 0,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			evaluationPeriods: 1,
			treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
		});
		appErrorsAlarm.addAlarmAction(notifyAlarmTopic);
		appErrorsAlarm.addOkAction(notifyAlarmTopic);

		// Security events: auth failures, rejected OTP codes, rate-limit hits and the like. The contract
		// with the backend is a top-level `security_event` field on the JSON log line (its value names
		// the event type), emitted at WARN. In logback-spring.xml the prod LogstashEncoder only copies
		// whitelisted MDC keys, so the backend either adds <includeMdcKeyName>security_event</...> or
		// logs it as a StructuredArguments.kv("security_event", ...) argument. A handful is normal
		// noise (typos, expired links); more than 50 in five minutes looks like brute force or abuse.
		const securityEventsFilter = logGroup.addMetricFilter("SecurityEvents", {
			filterPattern: logs.FilterPattern.literal('{ $.security_event = "*" }'),
			metricNamespace: "Adcca/Backend",
			metricName: "SecurityEvents",
			metricValue: "1",
			defaultValue: 0,
		});
		const securityEventsAlarm = new cloudwatch.Alarm(this, "SecurityEventsAlarm", {
			alarmName: "adcca-backend-security-events",
			alarmDescription:
				"More than 50 security events in 5 minutes (possible brute force; query security_event in /adcca/backend)",
			metric: securityEventsFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) }),
			threshold: 50,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			evaluationPeriods: 1,
			treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
		});
		securityEventsAlarm.addAlarmAction(notifyAlarmTopic);
		securityEventsAlarm.addOkAction(notifyAlarmTopic);

		// Spring Boot's "Started AdccaServiceApplication" line is written once per JVM start. A deploy
		// is one start; three in half an hour is a crash loop (OOM, bad config, failing migration)
		// that the watchdog and `--restart always` would otherwise hide.
		const appStartsFilter = logGroup.addMetricFilter("AppStarts", {
			filterPattern: logs.FilterPattern.literal('"Started AdccaServiceApplication"'),
			metricNamespace: "Adcca/Backend",
			metricName: "AppStarts",
			metricValue: "1",
			defaultValue: 0,
		});
		const appStartsAlarm = new cloudwatch.Alarm(this, "AppStartsAlarm", {
			alarmName: "adcca-backend-restart-loop",
			alarmDescription: "The backend JVM started 3+ times in 30 minutes (crash loop; check docker logs)",
			metric: appStartsFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(30) }),
			threshold: 3,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
			evaluationPeriods: 1,
			treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
		});
		appStartsAlarm.addAlarmAction(notifyAlarmTopic);
		appStartsAlarm.addOkAction(notifyAlarmTopic);

		// Dead-man switches: these alarm on the ABSENCE of a line, so missing data counts as breaching.
		// HEARTBEAT is written hourly by OtpCleanupScheduler.HEARTBEAT_MARKER. Two empty hours in a
		// row means the container is down, the database is unreachable, or logs stopped shipping.
		// It does not see Cloudflare, DNS or Caddy failing while the app itself is fine.
		const heartbeatFilter = logGroup.addMetricFilter("Heartbeat", {
			filterPattern: logs.FilterPattern.literal('"HEARTBEAT"'),
			metricNamespace: "Adcca/Backend",
			metricName: "Heartbeat",
			metricValue: "1",
		});
		const heartbeatAlarm = new cloudwatch.Alarm(this, "HeartbeatAlarm", {
			alarmName: "adcca-backend-heartbeat-missing",
			alarmDescription: "No HEARTBEAT log line for 2 hours: the backend or its database is down, or logs stopped",
			metric: heartbeatFilter.metric({ statistic: "Sum", period: cdk.Duration.hours(1) }),
			threshold: 1,
			comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
			evaluationPeriods: 2,
			treatMissingData: cloudwatch.TreatMissingData.BREACHING,
		});
		heartbeatAlarm.addAlarmAction(notifyAlarmTopic);
		heartbeatAlarm.addOkAction(notifyAlarmTopic);

		// INVOICE_RUN_COMPLETED is written by every 08:00 InvoiceScheduler run (InvoiceScheduler
		// .RUN_COMPLETED_MARKER), payment day or not. Invoices are money, so a skipped run matters.
		// Daily periods close at midnight UTC, so this can fire up to a day after the missed run.
		const invoiceRunFilter = logGroup.addMetricFilter("InvoiceRunCompleted", {
			filterPattern: logs.FilterPattern.literal('"INVOICE_RUN_COMPLETED"'),
			metricNamespace: "Adcca/Backend",
			metricName: "InvoiceRunCompleted",
			metricValue: "1",
		});
		const invoiceRunAlarm = new cloudwatch.Alarm(this, "InvoiceRunAlarm", {
			alarmName: "adcca-backend-invoice-run-missing",
			alarmDescription: "The daily invoice job did not complete (no INVOICE_RUN_COMPLETED line in a day)",
			metric: invoiceRunFilter.metric({ statistic: "Sum", period: cdk.Duration.days(1) }),
			threshold: 1,
			comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
			evaluationPeriods: 1,
			treatMissingData: cloudwatch.TreatMissingData.BREACHING,
		});
		invoiceRunAlarm.addAlarmAction(notifyAlarmTopic);
		invoiceRunAlarm.addOkAction(notifyAlarmTopic);

		// RECONCILIATION_COMPLETED is written by every successful 10:00 PaymentReconciliationScheduler
		// run (RUN_COMPLETED_MARKER). It settles payments whose ifthenpay callback never arrived and
		// reports forged ones, so a stopped run leaves paid invoices open and parents reminded.
		const reconciliationFilter = logGroup.addMetricFilter("ReconciliationCompleted", {
			filterPattern: logs.FilterPattern.literal('"RECONCILIATION_COMPLETED"'),
			metricNamespace: "Adcca/Backend",
			metricName: "ReconciliationCompleted",
			metricValue: "1",
		});
		const reconciliationAlarm = new cloudwatch.Alarm(this, "ReconciliationAlarm", {
			alarmName: "adcca-backend-reconciliation-missing",
			alarmDescription: "The daily payment reconciliation did not complete (no RECONCILIATION_COMPLETED line in a day)",
			metric: reconciliationFilter.metric({ statistic: "Sum", period: cdk.Duration.days(1) }),
			threshold: 1,
			comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
			evaluationPeriods: 1,
			treatMissingData: cloudwatch.TreatMissingData.BREACHING,
		});
		reconciliationAlarm.addAlarmAction(notifyAlarmTopic);
		reconciliationAlarm.addOkAction(notifyAlarmTopic);

		// The Docker awslogs driver writes the container's stream to this group, nothing more.
		// (CloudWatchAgentServerPolicy used to grant this, plus metrics and log groups account-wide.)
		logGroup.grantWrite(instanceRole);

		// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
		const secretArn = props.dbInstance.secret!.secretArn;

		// Refresh script — the single source of truth for how the backend container
		// is run. Used both at first boot and by the CD pipeline (via SSM SendCommand)
		// to roll out a new image with zero drift between the two paths.
		//
		// The script lives in scripts/adcca-refresh.sh (a real, shellcheck-able file);
		// here we read it and substitute the deploy-time __TOKENS__ with the resolved
		// CloudFormation values. The image tag itself is read from SSM at RUNTIME, so a
		// deploy that only pushes a new image + updates the SSM parameter can refresh
		// the running container without a CloudFormation update.
		const dbUrl = `jdbc:postgresql://${props.dbInstance.dbInstanceEndpointAddress}:${props.dbInstance.dbInstanceEndpointPort}/adcca`;
		const refreshScriptTemplate = fs.readFileSync(
			path.join(import.meta.dirname, "..", "scripts", "adcca-refresh.sh"),
			"utf-8",
		);
		const refreshScriptSubstitutions: Record<string, string> = {
			__REGION__: this.region,
			__REPO_URI__: repository.repositoryUri,
			__IMAGE_TAG_PARAM__: imageTagParameter.parameterName,
			__DB_SECRET_ID__: secretArn,
			__APP_SECRET_ID__: appSecrets.secretArn,
			__LOG_GROUP__: logGroup.logGroupName,
			__DB_URL__: dbUrl,
			__COGNITO_USER_POOL_ID__: props.userPool.userPoolId,
			__COGNITO_CLIENT_ID__: props.userPoolClient.userPoolClientId,
			__STORAGE_BUCKET_NAME__: props.documentsBucket.bucketName,
			__CORS_ALLOWED_ORIGINS__: props.frontendUrl,
			__EMAIL_SENDER__: CLUB_EMAIL,
			__EMAIL_CONTACT_RECIPIENT__: CLUB_EMAIL,
		};
		const refreshScript = Object.entries(refreshScriptSubstitutions).reduce(
			(script, [token, value]) => script.split(token).join(value),
			refreshScriptTemplate,
		);

		// Watchdog script — acts on the container's HEALTHCHECK verdict. Read from a
		// real file for the same reason as the refresh script: it stays shellcheck-able.
		const watchdogScript = fs.readFileSync(
			path.join(import.meta.dirname, "..", "scripts", "adcca-watchdog.sh"),
			"utf-8",
		);

		// Caddy image, pinned by digest in caddy/Dockerfile (the only place Dependabot can see it).
		const caddyDockerfile = fs.readFileSync(path.join(import.meta.dirname, "..", "caddy", "Dockerfile"), "utf-8");
		const caddyImage = /^FROM\s+(\S+)\s*$/m.exec(caddyDockerfile)?.[1];
		if (!caddyImage?.includes("@sha256:")) {
			throw new Error("infrastructure/caddy/Dockerfile must have a FROM line pinned by @sha256 digest");
		}
		const caddyfile = fs
			.readFileSync(path.join(import.meta.dirname, "..", "caddy", "Caddyfile"), "utf-8")
			.trimEnd()
			.replace("__API_HOST__", new URL(props.apiUrl).host);

		// Disk metric script — publishes DiskUsedPercent every five minutes (see the script).
		const diskMetricScript = fs.readFileSync(
			path.join(import.meta.dirname, "..", "scripts", "adcca-disk-metric.sh"),
			"utf-8",
		);

		// User data script: install Docker + Caddy, write refresh script, run it
		const userData = ec2.UserData.forLinux();
		userData.addCommands(
			// Install Docker
			"yum update -y",
			"yum install -y docker jq",
			"systemctl enable docker",
			"systemctl start docker",
			"usermod -aG docker ec2-user",

			// Write the reusable refresh script (heredoc quoted so nothing expands here)
			"cat > /usr/local/bin/adcca-refresh.sh << 'ADCCA_REFRESH_EOF'",
			refreshScript,
			"ADCCA_REFRESH_EOF",
			"chmod +x /usr/local/bin/adcca-refresh.sh",

			// Start the backend for the first time
			"/usr/local/bin/adcca-refresh.sh",

			// Caddy as a container, not a yum package.
			//
			// The previous install pulled an RPM from a copr repo pinned to
			// `epel-9-x86_64`, which cannot work on Graviton. The official Caddy image
			// is multi-arch, so this is architecture-agnostic. The named volumes keep
			// certificate storage in place should Caddy ever terminate TLS itself
			// (today Cloudflare does; see the API note below).
			//
			// --network host so `localhost:8080` reaches the backend container's
			// published port without a user-defined network.
			"mkdir -p /etc/caddy",
			"cat > /etc/caddy/Caddyfile << 'EOF'",
			caddyfile,
			"EOF",
			"docker rm -f adcca-caddy 2>/dev/null || true",
			// It may open port 80 and write to its volumes, nothing else; it normally uses 30 MB.
			// json-file logs are capped: Docker's default driver grows without limit.
			"docker run -d --name adcca-caddy --restart always --network host " +
				"--cap-drop ALL --cap-add NET_BIND_SERVICE --security-opt no-new-privileges " +
				"--read-only --tmpfs /tmp:rw,noexec,nosuid,nodev,size=16m " +
				"--memory 128m --memory-swap 128m --pids-limit 128 " +
				"--log-opt max-size=10m --log-opt max-file=3 " +
				"-v /etc/caddy/Caddyfile:/etc/caddy/Caddyfile:ro " +
				"-v adcca_caddy_data:/data -v adcca_caddy_config:/config " +
				caddyImage,

			// Watchdog: restart the backend when its HEALTHCHECK goes unhealthy.
			"cat > /usr/local/bin/adcca-watchdog.sh << 'ADCCA_WATCHDOG_EOF'",
			watchdogScript,
			"ADCCA_WATCHDOG_EOF",
			"chmod +x /usr/local/bin/adcca-watchdog.sh",

			"cat > /etc/systemd/system/adcca-watchdog.service << 'EOF'",
			"[Unit]",
			"Description=ADCCA backend health watchdog",
			"After=docker.service",
			"Requires=docker.service",
			"[Service]",
			"Type=oneshot",
			"ExecStart=/usr/local/bin/adcca-watchdog.sh",
			"EOF",

			"cat > /etc/systemd/system/adcca-watchdog.timer << 'EOF'",
			"[Unit]",
			"Description=Run the ADCCA backend health watchdog every minute",
			"[Timer]",
			"OnBootSec=3min",
			"OnUnitActiveSec=1min",
			"AccuracySec=15s",
			"[Install]",
			"WantedBy=timers.target",
			"EOF",

			// Disk metric: DiskUsedPercent to CloudWatch every five minutes.
			"cat > /usr/local/bin/adcca-disk-metric.sh << 'ADCCA_DISK_METRIC_EOF'",
			diskMetricScript,
			"ADCCA_DISK_METRIC_EOF",
			"chmod +x /usr/local/bin/adcca-disk-metric.sh",

			"cat > /etc/systemd/system/adcca-disk-metric.service << 'EOF'",
			"[Unit]",
			"Description=Publish the root volume usage to CloudWatch",
			"[Service]",
			"Type=oneshot",
			"ExecStart=/usr/local/bin/adcca-disk-metric.sh",
			"EOF",

			"cat > /etc/systemd/system/adcca-disk-metric.timer << 'EOF'",
			"[Unit]",
			"Description=Run the ADCCA disk metric publisher every five minutes",
			"[Timer]",
			"OnBootSec=2min",
			"OnUnitActiveSec=5min",
			"AccuracySec=30s",
			"[Install]",
			"WantedBy=timers.target",
			"EOF",

			"systemctl daemon-reload",
			"systemctl enable --now adcca-watchdog.timer",
			"systemctl enable --now adcca-disk-metric.timer",
		);

		// EC2 Instance
		const instance = new ec2.Instance(this, "BackendInstance", {
			// Also the tag the deploy role's SendCommand permission is scoped to (CicdStack).
			instanceName: "adcca-backend",
			// Graviton (t4g) rather than t3: same 2 GB of memory, ~20% cheaper, and
			// better price/performance. The backend image is built for linux/arm64 in
			// the CI and deploy workflows to match.
			instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.SMALL),
			// Pinned through cdk.context.json. Resolving "latest" at every deploy meant any
			// unrelated deploy replaced the instance whenever AWS published a new AMI (every few
			// weeks). To take a newer AMI deliberately:
			//   npx cdk context --reset "ssm:account=<acct>:parameterName=/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-6.1-arm64:region=eu-west-1"
			// then deploy (this replaces the instance).
			machineImage: ec2.MachineImage.latestAmazonLinux2023({
				cpuType: ec2.AmazonLinuxCpuType.ARM_64,
				cachedInContext: true,
			}),
			// IMDSv2 only (session tokens): blocks SSRF-style reads of the instance credentials.
			// The live instance already had it via the AL2023 AMI default; now it is declared.
			requireImdsv2: true,
			vpc: props.vpc,
			vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
			securityGroup: ec2SecurityGroup,
			role: instanceRole,
			userData,
			// Force a fresh instance whenever the user-data changes.
			//
			// Without this, CloudFormation attaches the new user-data and stops/starts the
			// instance, but cloud-init only runs user-data once per instance — so the
			// machine keeps the old bootstrap while the template claims otherwise. That
			// silent drift is especially dangerous here because the refresh script and the
			// Caddy/watchdog setup all live in user-data, and because the auto-recovery
			// alarm and any future replacement depend on that bootstrap being correct.
			//
			// CDK implements this by hashing the user-data into the logical ID, so a
			// change replaces the instance. The app is stateless (no local writes, S3 via
			// presigned URLs, state in RDS), so replacement is cheap and safe.
			userDataCausesReplacement: true,
			associatePublicIpAddress: true,
			blockDevices: [
				{
					deviceName: "/dev/xvda",
					volume: ec2.BlockDeviceVolume.ebs(20, {
						volumeType: ec2.EbsDeviceVolumeType.GP3,
						encrypted: true,
					}),
				},
			],
		});

		// Weekly OS patching. The instance is long-lived and `yum update` otherwise runs only at first
		// boot, so kernel and library fixes would pile up until the next replacement. State Manager
		// runs the AWS-managed patch baseline (no charge on EC2) through the SSM agent the instance
		// already has, and reboots if a patch needs it. Containers restart by themselves
		// (--restart always, adcca-watchdog.timer); expect the API to be down for about two minutes.
		//
		// State Manager schedules are in UTC: 03:00 UTC is 03:00 or 04:00 in Lisbon (Sunday night),
		// clear of the 07:00-09:00 jobs and of RDS maintenance (Thursday 23:17).
		new ssm.CfnAssociation(this, "WeeklyPatching", {
			associationName: "adcca-weekly-patching",
			name: "AWS-RunPatchBaseline",
			scheduleExpression: "cron(0 3 ? * SUN *)",
			parameters: { Operation: ["Install"], RebootOption: ["RebootIfNeeded"] },
			// By tag, not instance id, so the association survives an instance replacement.
			targets: [{ key: "tag:Name", values: ["adcca-backend"] }],
			// Do not run the moment it is created, right after the instance boots and patches itself.
			applyOnlyAtCronInterval: true,
			complianceSeverity: "MEDIUM",
		});

		// Elastic IP for stable public address
		const eip = new ec2.CfnEIP(this, "BackendEip", {
			instanceId: instance.instanceId,
		});
		// DNS (api.adcca.pt) points at this address, and a released EIP can never be
		// recovered — so keep it even if the stack is destroyed.
		eip.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

		// Auto-recovery on host failure.
		//
		// There is a single instance and no Auto Scaling group, so nothing otherwise
		// brings the app back if the underlying hardware fails — recovery time would be
		// however long it takes a human to notice. The `recover` action migrates the
		// instance to healthy hardware, preserving the instance ID, the EBS volume and
		// this Elastic IP.
		//
		// Covers host-level failure only. In-process failure (a wedged JVM) is handled
		// by the container HEALTHCHECK plus adcca-watchdog.timer.
		//
		// EC2 status-check metrics are published every minute at no cost, and the first
		// 10 CloudWatch alarms are free.
		const systemStatusAlarm = new cloudwatch.Alarm(this, "InstanceSystemStatusAlarm", {
			alarmName: "adcca-backend-system-status-failed",
			alarmDescription: "Backend EC2 system status check failed — recovering the instance",
			metric: new cloudwatch.Metric({
				namespace: "AWS/EC2",
				metricName: "StatusCheckFailed_System",
				dimensionsMap: { InstanceId: instance.instanceId },
				statistic: "Maximum",
				period: cdk.Duration.minutes(1),
			}),
			threshold: 0,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			// Two consecutive failed minutes, so a single blip does not trigger a recovery.
			evaluationPeriods: 2,
			treatMissingData: cloudwatch.TreatMissingData.MISSING,
		});
		systemStatusAlarm.addAlarmAction(
			new cloudwatchActions.Ec2Action(cloudwatchActions.Ec2InstanceAction.RECOVER),
			notifyAlarmTopic,
		);
		systemStatusAlarm.addOkAction(notifyAlarmTopic);

		// Browser crashes reported by the SPA (ClientErrorService.CLIENT_ERROR_MARKER). Dashboard only,
		// deliberately no alarm: they are WARN lines, one broken extension or an old tab can produce
		// them, and the daily digest already summarises them. A sudden climb after a deploy is the
		// signal worth looking for here.
		const clientErrorsFilter = logGroup.addMetricFilter("ClientErrors", {
			filterPattern: logs.FilterPattern.literal('"CLIENT_ERROR"'),
			metricNamespace: "Adcca/Backend",
			metricName: "ClientErrors",
			metricValue: "1",
			defaultValue: 0,
		});

		// The counterpart for the guest: the instance's own status check fails when the OS has hung
		// or run out of memory, which `recover` (host-level) does not fix but a reboot usually does.
		// The container comes back by itself (--restart always, adcca-watchdog.timer).
		const instanceStatusAlarm = new cloudwatch.Alarm(this, "InstanceStatusAlarm", {
			alarmName: "adcca-backend-instance-status-failed",
			alarmDescription: "Backend EC2 instance status check failed — rebooting the instance",
			metric: new cloudwatch.Metric({
				namespace: "AWS/EC2",
				metricName: "StatusCheckFailed_Instance",
				dimensionsMap: { InstanceId: instance.instanceId },
				statistic: "Maximum",
				period: cdk.Duration.minutes(1),
			}),
			threshold: 0,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			// Five minutes: the weekly patch reboot briefly fails this check on purpose, and a second
			// reboot while the first is still coming up would only prolong the outage.
			evaluationPeriods: 5,
			treatMissingData: cloudwatch.TreatMissingData.MISSING,
		});
		instanceStatusAlarm.addAlarmAction(
			new cloudwatchActions.Ec2Action(cloudwatchActions.Ec2InstanceAction.REBOOT),
			notifyAlarmTopic,
		);
		instanceStatusAlarm.addOkAction(notifyAlarmTopic);

		// The 20 GB root volume does not grow by itself. Docker images are pruned on every deploy and
		// the json-file logs are capped, so a climb past 85% means something else is filling it.
		// Missing data is not a breach: the heartbeat alarm already covers a silent instance.
		const diskUsedMetric = new cloudwatch.Metric({
			namespace: "Adcca/Host",
			metricName: "DiskUsedPercent",
			dimensionsMap: { InstanceId: instance.instanceId },
			statistic: "Maximum",
			period: cdk.Duration.minutes(5),
		});
		const diskUsedAlarm = new cloudwatch.Alarm(this, "DiskUsedAlarm", {
			alarmName: "adcca-backend-disk-used",
			alarmDescription: "The backend root volume is over 85% full (docker system df, journalctl --disk-usage)",
			metric: diskUsedMetric,
			threshold: 85,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			evaluationPeriods: 2,
			treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
		});
		diskUsedAlarm.addAlarmAction(notifyAlarmTopic);
		diskUsedAlarm.addOkAction(notifyAlarmTopic);

		// RDS storage autoscales from 20 GB to 50 GB; the instance only falls below 1 GB free for a
		// quarter of an hour when it is stuck at that ceiling (or autoscaling is not keeping up).
		const dbFreeStorageAlarm = new cloudwatch.Alarm(this, "DbFreeStorageAlarm", {
			alarmName: "adcca-database-low-storage",
			alarmDescription: "RDS has had under 1 GB of free storage for 15 minutes (autoscaling may have hit its limit)",
			metric: props.dbInstance.metricFreeStorageSpace({ statistic: "Minimum", period: cdk.Duration.minutes(5) }),
			threshold: 1024 * 1024 * 1024,
			comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
			evaluationPeriods: 3,
			treatMissingData: cloudwatch.TreatMissingData.MISSING,
		});
		dbFreeStorageAlarm.addAlarmAction(notifyAlarmTopic);
		dbFreeStorageAlarm.addOkAction(notifyAlarmTopic);

		// Log notifier: the alarms above say THAT something is wrong; this says WHAT. Every ERROR line
		// is emailed with its logger, message, flowId and the top of the stack trace (at most one email
		// per five minutes, with a count of the ones held back). The AppErrors alarm stays as the
		// backstop that works even if this function is broken. Source and tests: lambda/log-notifier.
		// Free tier: Lambda (1M requests, always free), Logs subscription delivery and SSM standard
		// parameters cost nothing at this volume.
		const notifierStateParameter = "/adcca/log-notifier/state";
		const logNotifier = new lambda.Function(this, "LogNotifier", {
			functionName: "adcca-log-notifier",
			description: "Emails the backend's ERROR log lines and a daily WARN digest",
			runtime: lambda.Runtime.PYTHON_3_12,
			architecture: lambda.Architecture.ARM_64,
			handler: "index.handler",
			code: lambda.Code.fromAsset(path.join(import.meta.dirname, "..", "lambda", "log-notifier"), {
				exclude: ["test_*.py", "__pycache__"],
			}),
			memorySize: 128,
			timeout: cdk.Duration.seconds(60),
			environment: {
				TOPIC_ARN: alarmTopic.topicArn,
				LOG_GROUP: logGroup.logGroupName,
				STATE_PARAM: notifierStateParameter,
			},
			logGroup: new logs.LogGroup(this, "LogNotifierLogGroup", {
				retention: logs.RetentionDays.TWO_WEEKS,
				removalPolicy: cdk.RemovalPolicy.DESTROY,
			}),
		});
		alarmTopic.grantPublish(logNotifier);
		// The throttle state (last email time, held-back count) lives in one standard parameter.
		logNotifier.addToRolePolicy(
			new iam.PolicyStatement({
				actions: ["ssm:GetParameter", "ssm:PutParameter"],
				resources: [
					this.formatArn({
						service: "ssm",
						resource: "parameter",
						// formatArn adds the "/" separator, so the name goes in without its leading one.
						resourceName: notifierStateParameter.replace(/^\//, ""),
					}),
				],
			}),
		);
		new logs.SubscriptionFilter(this, "ErrorLogsToNotifier", {
			logGroup,
			destination: new logsDestinations.LambdaDestination(logNotifier),
			filterPattern: logs.FilterPattern.literal('{ $.level = "ERROR" }'),
			filterName: "errors-to-notifier",
		});

		// Daily digest: WARN lines (including the SPA's CLIENT_ERROR reports) are too frequent to email
		// one by one, so once a day the same function summarises the last 24 hours with Logs Insights
		// (grouped by logger and message) and stays silent on a quiet day. EventBridge Scheduler is
		// used because it takes a time zone (09:30 Lisbon all year), which a plain rule cannot.
		logGroup.grant(logNotifier, "logs:StartQuery");
		// GetQueryResults has no resource-level permission; it only returns the caller's own queries.
		logNotifier.addToRolePolicy(new iam.PolicyStatement({ actions: ["logs:GetQueryResults"], resources: ["*"] }));

		const digestSchedulerRole = new iam.Role(this, "WarnDigestSchedulerRole", {
			assumedBy: new iam.ServicePrincipal("scheduler.amazonaws.com", {
				conditions: { StringEquals: { "aws:SourceAccount": this.account } },
			}),
		});
		logNotifier.grantInvoke(digestSchedulerRole);
		new scheduler.CfnSchedule(this, "WarnDigestSchedule", {
			name: "adcca-warn-digest",
			description: "Daily digest of backend WARN lines (log notifier, digest mode)",
			scheduleExpression: "cron(30 9 * * ? *)",
			scheduleExpressionTimezone: "Europe/Lisbon",
			flexibleTimeWindow: { mode: "OFF" },
			target: {
				arn: logNotifier.functionArn,
				roleArn: digestSchedulerRole.roleArn,
				input: JSON.stringify({ mode: "digest" }),
			},
		});

		// One dashboard (3 are free, with up to 50 metrics each) so "is something wrong?" is a single
		// page: alarm states first, then the metrics behind them, then the latest ERROR lines.
		const dashboard = new cloudwatch.Dashboard(this, "Dashboard", { dashboardName: "adcca" });
		dashboard.addWidgets(
			new cloudwatch.AlarmStatusWidget({
				title: "Alarms",
				width: 24,
				height: 4,
				alarms: [
					appErrorsAlarm,
					appStartsAlarm,
					heartbeatAlarm,
					invoiceRunAlarm,
					emailFailureAlarm,
					systemStatusAlarm,
					instanceStatusAlarm,
					dbFreeStorageAlarm,
					diskUsedAlarm,
				],
			}),
		);
		dashboard.addWidgets(
			new cloudwatch.GraphWidget({
				title: "Errors, restarts and browser crashes",
				width: 8,
				left: [
					appErrorsFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) }),
					appStartsFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) }),
					emailFailureMetricFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) }),
				],
				// Browser crashes are far more numerous than server errors; their own axis keeps both readable.
				right: [clientErrorsFilter.metric({ statistic: "Sum", period: cdk.Duration.minutes(5) })],
			}),
			new cloudwatch.GraphWidget({
				title: "Heartbeat and invoice run (per hour)",
				width: 8,
				left: [
					heartbeatFilter.metric({ statistic: "Sum", period: cdk.Duration.hours(1) }),
					invoiceRunFilter.metric({ statistic: "Sum", period: cdk.Duration.hours(1) }),
				],
			}),
			new cloudwatch.GraphWidget({
				title: "Backend CPU and disk (%)",
				width: 8,
				right: [diskUsedMetric],
				left: [
					new cloudwatch.Metric({
						namespace: "AWS/EC2",
						metricName: "CPUUtilization",
						dimensionsMap: { InstanceId: instance.instanceId },
						statistic: "Average",
						period: cdk.Duration.minutes(5),
					}),
				],
			}),
		);
		dashboard.addWidgets(
			new cloudwatch.GraphWidget({
				title: "Database CPU (%)",
				width: 8,
				left: [props.dbInstance.metricCPUUtilization({ period: cdk.Duration.minutes(5) })],
			}),
			new cloudwatch.GraphWidget({
				title: "Database connections",
				width: 8,
				left: [props.dbInstance.metricDatabaseConnections({ period: cdk.Duration.minutes(5) })],
			}),
			new cloudwatch.GraphWidget({
				title: "Database free storage (bytes)",
				width: 8,
				left: [props.dbInstance.metricFreeStorageSpace({ period: cdk.Duration.minutes(5) })],
			}),
		);
		dashboard.addWidgets(
			new cloudwatch.LogQueryWidget({
				title: "Latest ERROR lines",
				width: 24,
				height: 8,
				logGroupNames: [logGroup.logGroupName],
				queryLines: [
					"fields @timestamp, logger_name, message, flowId",
					'filter level = "ERROR"',
					"sort @timestamp desc",
					"limit 20",
				],
			}),
		);

		// How the API is reached: api.adcca.pt is a proxied Cloudflare record pointing at the
		// Elastic IP. Cloudflare terminates TLS and forwards plain HTTP to Caddy on :80, and
		// the security group admits only Cloudflare's ranges. There is no CloudFront in front
		// of the API: CloudFront rejects a bare IP as a custom origin.
		//
		// For Caddy to terminate TLS itself (Let's Encrypt), the record would have to become
		// DNS-only, the host in the Caddyfile would lose its "http://", and the security group would
		// open 80/443 to the world.

		// Outputs
		new cdk.CfnOutput(this, "EcrRepositoryUri", {
			value: repository.repositoryUri,
			description: "ECR repository URI for pushing backend images",
		});

		new cdk.CfnOutput(this, "InstancePublicIp", {
			value: eip.attrPublicIp,
			description: "Backend EC2 public IP (Elastic IP)",
		});

		new cdk.CfnOutput(this, "InstanceId", {
			value: instance.instanceId,
			description: "EC2 instance ID (for SSM access)",
		});

		new cdk.CfnOutput(this, "LogGroupName", {
			value: logGroup.logGroupName,
			description: "CloudWatch Log Group for backend application logs",
		});
	}
}

/** Cloudflare's published IPv4 edge ranges (https://www.cloudflare.com/ips-v4). */
const CLOUDFLARE_IPV4_RANGES = [
	"173.245.48.0/20",
	"103.21.244.0/22",
	"103.22.200.0/22",
	"103.31.4.0/22",
	"141.101.64.0/18",
	"108.162.192.0/18",
	"190.93.240.0/20",
	"188.114.96.0/20",
	"197.234.240.0/22",
	"198.41.128.0/17",
	"162.158.0.0/15",
	"104.16.0.0/13",
	"104.24.0.0/14",
	"172.64.0.0/13",
	"131.0.72.0/22",
];
