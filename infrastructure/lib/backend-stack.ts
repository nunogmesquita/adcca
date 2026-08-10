import * as cdk from "aws-cdk-lib";
import type * as cognito from "aws-cdk-lib/aws-cognito";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as iam from "aws-cdk-lib/aws-iam";
import * as logs from "aws-cdk-lib/aws-logs";
import type * as rds from "aws-cdk-lib/aws-rds";
import type * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

export interface BackendStackProps extends cdk.StackProps {
	vpc: ec2.Vpc;
	dbInstance: rds.DatabaseInstance;
	dbSecurityGroup: ec2.SecurityGroup;
	userPool: cognito.UserPool;
	documentsBucket: s3.Bucket;
}

export class BackendStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props: BackendStackProps) {
		super(scope, id, props);

		// ECR repository for backend images
		const repository = new ecr.Repository(this, "BackendRepo", {
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			lifecycleRules: [
				{
					maxImageCount: 5,
					description: "Keep last 5 images",
				},
			],
		});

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
				actions: ["cognito-idp:AdminCreateUser", "cognito-idp:AdminAddUserToGroup", "cognito-idp:AdminGetUser"],
				resources: [props.userPool.userPoolArn],
			}),
		);

		// S3 documents bucket permissions
		props.documentsBucket.grantReadWrite(instanceRole);

		// SSM Parameter Store — Google Calendar service account credentials (existing parameter)
		const googleCalendarCredentialsParam = cdk.aws_ssm.StringParameter.fromStringParameterName(
			this,
			"GoogleCalendarCredentials",
			"/adcca/google-calendar-credentials",
		);
		googleCalendarCredentialsParam.grantRead(instanceRole);

		// CloudWatch Logs — log group for backend application logs
		const logGroup = new logs.LogGroup(this, "BackendLogGroup", {
			logGroupName: "/adcca/backend",
			retention: logs.RetentionDays.TWO_WEEKS,
			removalPolicy: cdk.RemovalPolicy.DESTROY,
		});

		// CloudWatch Logs permissions (for Docker awslogs driver)
		instanceRole.addManagedPolicy(
			iam.ManagedPolicy.fromAwsManagedPolicyName("CloudWatchAgentServerPolicy"),
		);

		// User data script: install Docker, Caddy, pull image, run
		const userData = ec2.UserData.forLinux();
		// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
		const secretArn = props.dbInstance.secret!.secretArn;
		userData.addCommands(
			// Install Docker
			"yum update -y",
			"yum install -y docker jq",
			"systemctl enable docker",
			"systemctl start docker",
			"usermod -aG docker ec2-user",

			// Install Caddy
			"yum install -y yum-utils",
			"yum-config-manager --add-repo https://copr.fedorainfracloud.org/coprs/caddy/caddy/repo/epel-9-x86_64/",
			"yum install -y caddy",

			// Fetch DB credentials from Secrets Manager
			`DB_SECRET=$(aws secretsmanager get-secret-value --secret-id ${secretArn} --region ${this.region} --query SecretString --output text)`,
			"DB_USERNAME=$(echo $DB_SECRET | jq -r .username)",
			"DB_PASSWORD=$(echo $DB_SECRET | jq -r .password)",

			// Login to ECR
			`aws ecr get-login-password --region ${this.region} | docker login --username AWS --password-stdin ${repository.repositoryUri}`,

			// Pull and run backend container (with awslogs driver for CloudWatch)
			`docker pull ${repository.repositoryUri}:latest || true`,
			[
				"docker run -d --name adcca-backend --restart always -p 8080:8080",
				`--log-driver=awslogs`,
				`--log-opt awslogs-region=${this.region}`,
				`--log-opt awslogs-group=${logGroup.logGroupName}`,
				`--log-opt awslogs-stream-prefix=backend`,
				`--log-opt awslogs-multiline-pattern='^\\{"ts"'`,
				`-e SPRING_PROFILES_ACTIVE=prod`,
				`-e DB_URL=jdbc:postgresql://${props.dbInstance.dbInstanceEndpointAddress}:${props.dbInstance.dbInstanceEndpointPort}/adcca`,
				"-e DB_USERNAME=$DB_USERNAME",
				"-e DB_PASSWORD=$DB_PASSWORD",
				`-e COGNITO_USER_POOL_ID=${props.userPool.userPoolId}`,
				`-e COGNITO_REGION=${this.region}`,
				`-e APP_STORAGE_BUCKET_NAME=${props.documentsBucket.bucketName}`,
				`-e APP_STORAGE_REGION=${this.region}`,
				`-e GOOGLE_CALENDAR_CREDENTIALS_PARAMETER_NAME=${googleCalendarCredentialsParam.parameterName}`,
				`${repository.repositoryUri}:latest`,
			].join(" "),

			// Configure Caddy (reverse proxy with automatic HTTPS)
			"cat > /etc/caddy/Caddyfile << EOF",
			":80 {",
			"  reverse_proxy localhost:8080",
			"}",
			"EOF",
			"systemctl enable caddy",
			"systemctl start caddy",
		);

		// EC2 Instance
		const instance = new ec2.Instance(this, "BackendInstance", {
			instanceName: "adcca-backend",
			instanceType: ec2.InstanceType.of(ec2.InstanceClass.T3, ec2.InstanceSize.SMALL),
			machineImage: ec2.MachineImage.latestAmazonLinux2023(),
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
