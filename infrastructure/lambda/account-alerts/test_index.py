import base64
import gzip
import json
import unittest

import index

NUNO = {"type": "IAMUser", "arn": "arn:aws:iam::111122223333:user/nuno", "userName": "nuno"}
ROOT = {"type": "Root", "arn": "arn:aws:iam::111122223333:root"}
DEPLOY = {
    "type": "AssumedRole",
    "arn": "arn:aws:sts::111122223333:assumed-role/cdk-cfn-exec-role/AWSCloudFormation",
    "invokedBy": "cloudformation.amazonaws.com",
}


def activity(name, source="iam.amazonaws.com", identity=NUNO, read_only=False, **extra):
    return {
        "eventTime": "2026-12-31T09:52:19Z",
        "eventName": name,
        "eventSource": source,
        "awsRegion": "us-east-1",
        "sourceIPAddress": "203.0.113.7",
        "eventID": "945d11c8-1887-401c-8475-60790f2424d3",
        "eventType": "AwsApiCall",
        "readOnly": read_only,
        "userIdentity": identity,
        **extra,
    }


def sign_in(result, identity=NUNO):
    extra = {"errorMessage": "Failed authentication"} if result == "Failure" else {}
    return {
        **activity("ConsoleLogin", "signin.amazonaws.com", identity, **extra),
        "eventType": "AwsConsoleSignIn",
        "responseElements": {"ConsoleLogin": result},
    }


def batch(*events, message_type="DATA_MESSAGE"):
    payload = {"messageType": message_type, "logEvents": [{"message": json.dumps(e)} for e in events]}
    return {"awslogs": {"data": base64.b64encode(gzip.compress(json.dumps(payload).encode())).decode()}}


class FakeSns:
    def __init__(self):
        self.emails = []

    def publish(self, **kwargs):
        self.emails.append(kwargs)


class AccountAlertsTest(unittest.TestCase):
    def setUp(self):
        self.sns = FakeSns()
        self.time = 1_000_000
        self.sign_ins = {"last_email": 0, "held_back": 0}

    def send(self, *events, **kwargs):
        deps = index.Deps(self.sns, now=lambda: self.time, env={"TOPIC_ARN": "topic"})
        return index.handle(batch(*events, **kwargs), deps, self.sign_ins)

    def last(self):
        return self.sns.emails[-1]["Message"]

    def test_a_change_to_keys_is_emailed_with_who_when_and_where(self):
        self.send(activity("CreateAccessKey", requestParameters={"userName": "nuno"}))

        email = self.sns.emails[0]
        self.assertEqual("topic", email["TopicArn"])
        self.assertEqual("[ADCCA] Alerta na conta AWS", email["Subject"])
        for text in (
            "Alteração a utilizadores, chaves ou permissões: CreateAccessKey",
            "Quando: 2026-12-31 09:52:19 UTC",
            "Quem: arn:aws:iam::111122223333:user/nuno",
            "De: 203.0.113.7 (us-east-1)",
            'Pedido: {"userName": "nuno"}',
            "#/events/945d11c8-1887-401c-8475-60790f2424d3",
        ):
            self.assertIn(text, email["Message"])

    def test_what_a_deploy_changes_is_not_emailed(self):
        self.send(
            activity("PutRolePolicy", identity=DEPLOY),
            activity("UpdateTrail", "cloudtrail.amazonaws.com", DEPLOY),
            activity("CreateBackupPlan", "backup.amazonaws.com", DEPLOY),
        )
        self.assertEqual([], self.sns.emails)

    def test_reading_and_signing_in_are_not_emailed(self):
        self.send(activity("ListUsers", read_only=True), sign_in("Success"))
        self.assertEqual([], self.sns.emails)

    def test_stopping_the_activity_log_or_the_copies_is_emailed(self):
        self.send(activity("StopLogging", "cloudtrail.amazonaws.com"))
        self.assertIn("Alteração ao registo de atividade da conta: StopLogging", self.last())
        self.send(activity("DeleteBackupPlan", "backup.amazonaws.com"))
        self.assertIn("Alteração às cópias de segurança: DeleteBackupPlan", self.last())

    def test_what_the_backup_service_reports_about_itself_is_not_emailed(self):
        event = activity("BackupJobCompleted", "backup.amazonaws.com", {"invokedBy": "backup.amazonaws.com"})
        self.send({**event, "eventType": "AwsServiceEvent"})
        self.assertEqual([], self.sns.emails)

    def test_a_refused_attempt_is_emailed_with_the_refusal(self):
        self.send(activity("CreateUser", errorCode="AccessDenied"))
        self.assertIn("Recusado: AccessDenied", self.last())

    def test_every_use_of_root_is_emailed_except_looking_around_the_console(self):
        console = {"sessionCredentialFromConsole": "true"}
        self.send(activity("DescribeInstances", "ec2.amazonaws.com", ROOT, read_only=True, **console))
        self.assertEqual([], self.sns.emails)

        self.send(sign_in("Success", ROOT))
        self.assertIn("Conta principal (root) usada: ConsoleLogin", self.last())
        self.send(activity("RunInstances", "ec2.amazonaws.com", ROOT, **console))
        self.assertIn("Conta principal (root) usada: RunInstances", self.last())
        # With an access key, even a read is something nobody here does.
        self.send(activity("ListBuckets", "s3.amazonaws.com", ROOT, read_only=True))
        self.assertIn("Conta principal (root) usada: ListBuckets", self.last())

    def test_a_failed_sign_in_is_emailed(self):
        self.send(sign_in("Failure"))
        self.assertIn("Entrada falhada na consola da AWS", self.last())
        self.assertIn("Recusado: Failed authentication", self.last())

    def test_a_failed_sign_in_with_an_unknown_name_says_so(self):
        unknown = {"type": "IAMUser", "userName": "HIDDEN_DUE_TO_SECURITY_REASONS"}
        self.send(sign_in("Failure", unknown))
        self.assertIn("Quem: um utilizador que não existe", self.last())

    def test_guessing_passwords_sends_one_email_an_hour_with_the_count(self):
        self.send(sign_in("Failure"))
        for _ in range(3):
            self.time += 60
            self.send(sign_in("Failure"), sign_in("Failure"))
        self.assertEqual(1, len(self.sns.emails))

        self.time += 3600
        self.send(sign_in("Failure"))
        self.assertEqual(2, len(self.sns.emails))
        self.assertIn("mais 6 entradas falhadas", self.last())

    def test_guessing_passwords_never_holds_back_another_alert(self):
        self.send(sign_in("Failure"))
        self.send(sign_in("Failure"), activity("CreateUser"))
        self.assertEqual(2, len(self.sns.emails))
        self.assertIn("CreateUser", self.last())

    def test_a_long_batch_is_cut_and_says_how_many_are_left(self):
        self.send(*[activity("CreateUser") for _ in range(23)])
        self.assertEqual("[ADCCA] Alerta na conta AWS (23)", self.sns.emails[0]["Subject"])
        self.assertIn("E mais 3 no registo de atividade.", self.last())

    def test_the_subscription_check_sends_nothing(self):
        self.assertEqual({"sent": False}, self.send(message_type="CONTROL_MESSAGE"))


if __name__ == "__main__":
    unittest.main()
