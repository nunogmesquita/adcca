"""Emails what matters in the AWS account's activity log (CloudTrail), minutes after it happens.

The trail writes the management events of every region to one log group. A subscription filter
(security-stack.ts) hands over the few that may matter, and `describe` decides which are emailed:

* a failed sign-in to the AWS console;
* any use of the root account;
* a change to users, keys or permissions, to the activity log itself or to the locked copies,
  unless a deploy (CloudFormation) made it.

Only the standard library and boto3 (already in the Lambda runtime) are used, so the function is
deployed as a plain directory with no build step.
"""

import base64
import gzip
import json
import os
import time

CHANGES = {
    "iam.amazonaws.com": "Alteração a utilizadores, chaves ou permissões",
    "cloudtrail.amazonaws.com": "Alteração ao registo de atividade da conta",
    "backup.amazonaws.com": "Alteração às cópias de segurança",
}
FAILED_SIGN_IN = "Entrada falhada na consola da AWS"
ROOT_USED = "Conta principal (root) usada"
DEPLOY = "cloudformation.amazonaws.com"

MAX_EVENTS = 20
MAX_TEXT = 400
SIGN_IN_QUIET_SECONDS = 3600


class Deps:
    """Everything with a side effect, so tests can replace it."""

    def __init__(self, sns, now=time.time, env=None):
        self.sns = sns
        self.now = now
        self.topic_arn = (os.environ if env is None else env)["TOPIC_ARN"]


# Someone guessing passwords must not fill the inbox: at most one email an hour about failed sign-ins,
# with the number held back. In memory is enough, since the function stays loaded while they keep coming.
sign_ins = {"last_email": 0, "held_back": 0}


def handler(event, context):
    import boto3  # imported here so the unit tests run without boto3 installed

    return handle(event, Deps(boto3.client("sns")), sign_ins)


def handle(event, deps, sign_ins):
    found = [(title, e) for e in decode(event) for title in [describe(e)] if title]
    failed = [f for f in found if f[0] == FAILED_SIGN_IN]
    # Everything else always goes out at once, whatever is being held back.
    found = [f for f in found if f[0] != FAILED_SIGN_IN]
    held_back = 0
    if failed:
        now = deps.now()
        if now - sign_ins["last_email"] < SIGN_IN_QUIET_SECONDS:
            sign_ins["held_back"] += len(failed)
        else:
            held_back = sign_ins["held_back"]
            sign_ins.update(last_email=now, held_back=0)
            found += failed
    if not found:
        return {"sent": False}
    deps.sns.publish(TopicArn=deps.topic_arn, Subject=subject(found), Message=body(found, held_back))
    return {"sent": True, "events": len(found)}


def decode(event):
    payload = json.loads(gzip.decompress(base64.b64decode(event["awslogs"]["data"])))
    if payload.get("messageType") != "DATA_MESSAGE":
        return []
    return [json.loads(e["message"]) for e in payload.get("logEvents", [])]


def describe(event):
    """What happened, or None when it needs no email."""
    if event.get("eventType") == "AwsServiceEvent":
        return None
    identity = event.get("userIdentity") or {}
    name = event.get("eventName", "?")
    if name == "ConsoleLogin" and (event.get("responseElements") or {}).get("ConsoleLogin") != "Success":
        return FAILED_SIGN_IN
    if identity.get("type") == "Root":
        return None if only_looking(event) else "%s: %s" % (ROOT_USED, name)
    source = event.get("eventSource")
    if source in CHANGES and not event.get("readOnly") and identity.get("invokedBy") != DEPLOY:
        return "%s: %s" % (CHANGES[source], name)
    return None


def only_looking(event):
    """One of the many reads behind a console page; the sign-in before it already sent an email."""
    from_console = str(event.get("sessionCredentialFromConsole")).lower() == "true"
    return bool(event.get("readOnly")) and from_console


def who(event):
    identity = event.get("userIdentity") or {}
    if identity.get("userName") == "HIDDEN_DUE_TO_SECURITY_REASONS":
        return "um utilizador que não existe"
    name = identity.get("arn") or identity.get("userName") or identity.get("type") or "?"
    service = identity.get("invokedBy")
    return "%s, através de %s" % (name, service) if service else name


def clip(text):
    return text if len(text) <= MAX_TEXT else text[: MAX_TEXT - 1] + "…"


def details(title, event):
    region = event.get("awsRegion", "?")
    lines = [
        title,
        "Quando: %s UTC" % event.get("eventTime", "?").replace("T", " ").rstrip("Z"),
        "Quem: %s" % who(event),
        "De: %s (%s)" % (event.get("sourceIPAddress", "?"), region),
    ]
    if event.get("requestParameters"):
        lines.append("Pedido: " + clip(json.dumps(event["requestParameters"], ensure_ascii=False)))
    error = event.get("errorCode") or event.get("errorMessage")
    if error:
        lines.append("Recusado: %s" % error)
    if event.get("eventID"):
        lines.append(
            "Detalhe: https://%s.console.aws.amazon.com/cloudtrailv2/home?region=%s#/events/%s"
            % (region, region, event["eventID"])
        )
    return "\n".join(lines)


def subject(found):
    # SNS takes plain ASCII here.
    return "[ADCCA] Alerta na conta AWS" + (" (%d)" % len(found) if len(found) > 1 else "")


def body(found, held_back):
    parts = [details(title, event) for title, event in found[:MAX_EVENTS]]
    if len(found) > MAX_EVENTS:
        parts.append("E mais %d no registo de atividade." % (len(found) - MAX_EVENTS))
    if held_back:
        parts.append("Desde o último aviso houve mais %d entradas falhadas." % held_back)
    parts.append("Se não reconhece isto, mude já a palavra-passe da conta AWS e apague as chaves de acesso.")
    return "\n\n".join(parts)
