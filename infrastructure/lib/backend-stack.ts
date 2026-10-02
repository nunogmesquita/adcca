import * as fs from "node:fs";
import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cloudwatchActions from "aws-cdk-lib/aws-cloudwatch-actions";
import type * as cognito from "aws-cdk-lib/aws-cognito";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as iam from "aws-cdk-lib/aws-iam";
import * as logs from "aws-cdk-lib/aws-logs";
import type * as rds from "aws-cdk-lib/aws-rds";
import type * as s3 from "aws-cdk-lib/aws-s3";
import type {Construct} from "constructs";

export interface BackendStackProps extends cdk.StackProps {
	vpc: ec2.Vpc;
	dbInstance: rds.DatabaseInstance;
	dbSecurityGroup: ec2.SecurityGroup;
	userPool: cognito.UserPool;
	documentsBucket: s3.Bucket;
	/**
	 * Comma-separated list of origins allowed by the backend CORS config.
	 * During the MVP this is the frontend CloudFront URL; defaults to the
	 * production domain.
	 */
	corsAllowedOrigins?: string;
	/**
	 * SES sender address. During the MVP this should be an individual email
	 * verified in SES (sandbox), since the adcca.pt domain isn't verified yet.
	 */
	emailSender?: string;
	/**
	 * Recipient for contact-form emails.
	 */
	emailContactRecipient?: string;
}

export class BackendStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props: BackendStackProps) {
		super(scope, id, props);

		const corsAllowedOrigins = props.corsAllowedOrigins ?? "https://adcca.pt,https://www.adcca.pt";
		// Default to info@adcca.pt: a real, verifiable mailbox. noreply@adcca.pt
		// does not exist, so it cannot be an SES sender (sandbox requires verified senders).
		const emailSender = props.emailSender ?? "info@adcca.pt";
		const emailContactRecipient = props.emailContactRecipient ?? "info@adcca.pt";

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
		const imageTagParameter = cdk.aws_ssm.StringParameter.fromStringParameterName(
			this,
			"BackendImageTag",
			"/adcca/backend/image-tag",
		);

		// Security group for EC2 instance
		const ec2SecurityGroup = new ec2.SecurityGroup(this, "Ec2SecurityGroup", {
			vpc: props.vpc,
			description: "Allow HTTP/HTTPS traffic to backend EC2",
			allowAllOutbound: true,
		});
		ec2SecurityGroup.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), "Allow HTTP");
		ec2SecurityGroup.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), "Allow HTTPS");

		// Allow EC2 to connect to RDS (using VPC CIDR to avoid cross-stack cycle)
		props.dbSecurityGroup.addIngressRule(
			ec2.Peer.ipv4(props.vpc.vpcCidrBlock),
			ec2.Port.tcp(5432),
			"Allow VPC traffic to PostgreSQL",
		);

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

		// Cognito permissions (create parent accounts)
		instanceRole.addToPolicy(
			new iam.PolicyStatement({
				// Must stay in sync with the admin SDK calls in CognitoService.kt.
				// AdminDisableUser backs account deactivation; CognitoService rethrows
				// on failure, so a missing grant surfaces as a 500 on a user-facing flow.
				actions: [
					"cognito-idp:AdminCreateUser",
					"cognito-idp:AdminAddUserToGroup",
					"cognito-idp:AdminGetUser",
					"cognito-idp:AdminDisableUser",
				],
				resources: [props.userPool.userPoolArn],
			}),
		);

		// S3 documents bucket permissions
		props.documentsBucket.grantReadWrite(instanceRole);

		// No Google Calendar credentials parameter here.
		//
		// The integration is disabled (app.google-calendar.enabled defaults to false), so
		// the instance has nothing to read. Note that referencing it with
		// StringParameter.fromStringParameterName would NOT have been free: CDK implements
		// that as a CloudFormation AWS::SSM::Parameter::Value<String> parameter, which
		// CloudFormation resolves at deploy time and which fails the whole stack if the
		// parameter is absent. To re-enable the feature, create
		// /adcca/google-calendar-credentials as a SecureString first, then add the lookup,
		// the grantRead, and the GOOGLE_CALENDAR_CREDENTIALS_PARAMETER_NAME substitution
		// back alongside APP_GOOGLE_CALENDAR_ENABLED=true.

		// Allow the instance (boot + refresh script) to read the image tag parameter.
		imageTagParameter.grantRead(instanceRole);

		// CloudWatch Logs — log group for backend application logs
		const logGroup = new logs.LogGroup(this, "BackendLogGroup", {
			logGroupName: "/adcca/backend",
			retention: logs.RetentionDays.TWO_WEEKS,
			removalPolicy: cdk.RemovalPolicy.DESTROY,
		});

		// CloudWatch Logs permissions (for Docker awslogs driver)
		instanceRole.addManagedPolicy(iam.ManagedPolicy.fromAwsManagedPolicyName("CloudWatchAgentServerPolicy"));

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
		const refreshScriptTemplate = fs.readFileSync(path.join(__dirname, "..", "scripts", "adcca-refresh.sh"), "utf-8");
		const refreshScriptSubstitutions: Record<string, string> = {
			__REGION__: this.region,
			__REPO_URI__: repository.repositoryUri,
			__IMAGE_TAG_PARAM__: imageTagParameter.parameterName,
			__DB_SECRET_ID__: secretArn,
			__LOG_GROUP__: logGroup.logGroupName,
			__DB_URL__: dbUrl,
			__COGNITO_USER_POOL_ID__: props.userPool.userPoolId,
			__STORAGE_BUCKET_NAME__: props.documentsBucket.bucketName,
			__CORS_ALLOWED_ORIGINS__: corsAllowedOrigins,
			__EMAIL_SENDER__: emailSender,
			__EMAIL_CONTACT_RECIPIENT__: emailContactRecipient,
		};
		const refreshScript = Object.entries(refreshScriptSubstitutions).reduce(
			(script, [token, value]) => script.split(token).join(value),
			refreshScriptTemplate,
		);

		// Watchdog script — acts on the container's HEALTHCHECK verdict. Read from a
		// real file for the same reason as the refresh script: it stays shellcheck-able.
		const watchdogScript = fs.readFileSync(path.join(__dirname, "..", "scripts", "adcca-watchdog.sh"), "utf-8");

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
			// is multi-arch, so this is architecture-agnostic. The named volumes also
			// mean certificate storage is already in place for when Caddy takes over
			// TLS from CloudFront (Let's Encrypt) on api.adcca.pt.
			//
			// --network host so `localhost:8080` reaches the backend container's
			// published port without a user-defined network.
			"mkdir -p /etc/caddy",
			"cat > /etc/caddy/Caddyfile << 'EOF'",
			":80 {",
			"  reverse_proxy localhost:8080",
			"}",
			"EOF",
			"docker rm -f adcca-caddy 2>/dev/null || true",
			"docker run -d --name adcca-caddy --restart always --network host " +
				"-v /etc/caddy/Caddyfile:/etc/caddy/Caddyfile:ro " +
				"-v adcca_caddy_data:/data -v adcca_caddy_config:/config " +
				"caddy:2-alpine",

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

			"systemctl daemon-reload",
			"systemctl enable --now adcca-watchdog.timer",
		);

		// EC2 Instance
		const instance = new ec2.Instance(this, "BackendInstance", {
			instanceName: "adcca-backend",
			// Graviton (t4g) rather than t3: same 2 GB of memory, ~20% cheaper, and
			// better price/performance. The backend image is built for linux/arm64 in
			// the CI and deploy workflows to match.
			instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.SMALL),
			machineImage: ec2.MachineImage.latestAmazonLinux2023({
				cpuType: ec2.AmazonLinuxCpuType.ARM_64,
			}),
			vpc: props.vpc,
			vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
			securityGroup: ec2SecurityGroup,
			role: instanceRole,
			userData,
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

		// Elastic IP for stable public address
		const eip = new ec2.CfnEIP(this, "BackendEip", {
			instanceId: instance.instanceId,
		});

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
				dimensionsMap: {InstanceId: instance.instanceId},
				statistic: "Maximum",
				period: cdk.Duration.minutes(1),
			}),
			threshold: 0,
			comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
			// Two consecutive failed minutes, so a single blip does not trigger a recovery.
			evaluationPeriods: 2,
			treatMissingData: cloudwatch.TreatMissingData.MISSING,
		});
		systemStatusAlarm.addAlarmAction(new cloudwatchActions.Ec2Action(cloudwatchActions.Ec2InstanceAction.RECOVER));

		// CloudFront distribution in front of the backend.
		//
		// During the MVP there is no custom domain, so the SPA is served from a
		// CloudFront *.cloudfront.net URL (HTTPS). A browser on an HTTPS page cannot
		// call the EC2 instance over HTTP (mixed content), so we front the backend
		// with CloudFront to terminate TLS and proxy to the instance over HTTP.
		//
		// Caddy on the instance stays HTTP-only (no cert): CloudFront handles HTTPS.
		// When a real domain (e.g. api.adcca.pt) is available later, this can be
		// swapped for an alias + ACM cert and Caddy's automatic HTTPS re-enabled.
		const apiOrigin = new origins.HttpOrigin(eip.attrPublicIp, {
			protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
			httpPort: 80,
			// The EC2 uses a self-signed/no cert; only HTTP is exposed via Caddy.
			readTimeout: cdk.Duration.seconds(30),
		});

		const apiDistribution = new cloudfront.Distribution(this, "ApiDistribution", {
			comment: "ADCCA backend API (HTTPS termination in front of EC2)",
			defaultBehavior: {
				origin: apiOrigin,
				viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
				// The API is dynamic and authenticated: never cache, and forward the
				// Authorization header, all query strings, and cookies to the origin.
				cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
				originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
				allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
			},
		});

		// Outputs
		new cdk.CfnOutput(this, "EcrRepositoryUri", {
			value: repository.repositoryUri,
			description: "ECR repository URI for pushing backend images",
		});

		new cdk.CfnOutput(this, "InstancePublicIp", {
			value: eip.attrPublicIp,
			description: "Backend EC2 public IP (Elastic IP)",
		});

		new cdk.CfnOutput(this, "ApiDistributionUrl", {
			value: `https://${apiDistribution.distributionDomainName}`,
			description: "Backend API URL (CloudFront, HTTPS) — use as VITE_API_URL and in CORS/allowed-origins",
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
