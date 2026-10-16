"""Emails the backend's ERROR log lines as they happen, and a daily digest of its WARN lines.

Two entry points, one function (see the "Log notifier" section of backend-stack.ts):

* CloudWatch Logs subscription filter (pattern `{ $.level = "ERROR" }`): the event carries a
  gzipped, base64 batch of matching lines. They are formatted into one email, at most one
  every THROTTLE_SECONDS; lines arriving inside the window are only counted and the count is
  reported in the next email, so a failing loop cannot flood the inbox.
* EventBridge Scheduler, `{"mode": "digest"}`: a Logs Insights summary of the last 24 hours
  of WARN lines (which includes the SPA's CLIENT_ERROR reports). Nothing is sent on a quiet day.

Emails go through the existing alarm SNS topic, so they reach the same recipients as the alarms.
Only the standard library and boto3 (already in the Lambda runtime) are used, so the function
is deployed as a plain directory with no build step.
"""

import base64
import gzip
import json
import os
import time

THROTTLE_SECONDS = 300
MAX_LINES = 20
MAX_STACK_LINES = 8
MAX_TEXT = 300
DIGEST_WINDOW_SECONDS = 24 * 60 * 60
QUERY_POLL_SECONDS = 1
QUERY_MAX_POLLS = 40

WARN_QUERY = (
    "fields substr(message, 0, 120) as msg "
    '| filter level = "WARN" '
    "| stats count(*) as n by logger_name, msg "
    "| sort n desc | limit 20"
)
ERROR_COUNT_QUERY = 'filter level = "ERROR" | stats count(*) as n'


class Deps:
    """Everything with a side effect, so tests can replace it."""

    def __init__(self, sns, ssm, logs, now=time.time, sleep=time.sleep, env=None):
        self.sns = sns
        self.ssm = ssm
        self.logs = logs
        self.now = now
        self.sleep = sleep
        env = os.environ if env is None else env
        self.topic_arn = env["TOPIC_ARN"]
        self.log_group = env["LOG_GROUP"]
        self.state_param = env["STATE_PARAM"]
        self.region = env.get("AWS_REGION", "eu-west-1")

    @classmethod
    def from_env(cls):
        import boto3  # imported here so the unit tests run without boto3 installed

        return cls(boto3.client("sns"), boto3.client("ssm"), boto3.client("logs"))


def handler(event, context):
    return handle(event, Deps.from_env())


def handle(event, deps):
    if event.get("mode") == "digest":
        return send_digest(deps)
    return notify_errors(event, deps)


# ── ERROR lines ────────────────────────────────────────────────────────────


def decode_subscription(event):
    payload = json.loads(gzip.decompress(base64.b64decode(event["awslogs"]["data"])))
    if payload.get("messageType") != "DATA_MESSAGE":
        return []
    return [e["message"] for e in payload.get("logEvents", [])]


def clip(text, limit=MAX_TEXT):
    text = str(text)
    return text if len(text) <= limit else text[: limit - 1] + "…"


def format_line(raw):
    """One log line as readable text; anything that is not the backend's JSON is passed through."""
    try:
        doc = json.loads(raw)
    except ValueError:
        return clip(raw, MAX_TEXT * 2)
    if not isinstance(doc, dict):
        return clip(raw, MAX_TEXT * 2)

    head = " | ".join(str(doc[k]) for k in ("ts", "logger_name") if doc.get(k))
    out = [head, clip(doc.get("message", ""))]
    if doc.get("flowId"):
        out.append("flowId: " + str(doc["flowId"]))
    stack = str(doc.get("stack_trace", "")).splitlines()
    for line in stack[:MAX_STACK_LINES]:
        out.append("    " + clip(line, 200))
    if len(stack) > MAX_STACK_LINES:
        out.append("    … (%d more lines)" % (len(stack) - MAX_STACK_LINES))
    return "\n".join(part for part in out if part)


def console_link(deps):
    return (
        "https://%s.console.aws.amazon.com/cloudwatch/home?region=%s"
        "#logsV2:log-groups/log-group/%s"
        % (deps.region, deps.region, deps.log_group.replace("/", "$252F"))
    )


def build_error_email(lines, suppressed, deps):
    count = len(lines)
    subject = "[ADCCA] %d %s no backend" % (count, "erro" if count == 1 else "erros")
    shown = lines[:MAX_LINES]
    parts = [format_line(raw) for raw in shown]
    body = ("\n\n" + "-" * 40 + "\n\n").join(parts)
    notes = []
    if count > len(shown):
        notes.append("%d linhas omitidas neste email." % (count - len(shown)))
    if suppressed:
        notes.append(
            "%d erros adicionais desde o ultimo email (limite de um email por %d minutos)."
            % (suppressed, THROTTLE_SECONDS // 60)
        )
    footer = "\n".join(notes + ["Logs: " + console_link(deps), "Procure pelo flowId para seguir um pedido."])
    return subject, body + "\n\n" + footer


def load_state(deps):
    try:
        value = deps.ssm.get_parameter(Name=deps.state_param)["Parameter"]["Value"]
        return json.loads(value)
    except Exception as err:  # botocore's ClientError, recognised by its error code
        code = getattr(err, "response", {}).get("Error", {}).get("Code")
        if code == "ParameterNotFound":
            return {"lastSent": 0, "suppressed": 0}
        raise


def save_state(deps, state):
    deps.ssm.put_parameter(Name=deps.state_param, Value=json.dumps(state), Type="String", Overwrite=True)


def notify_errors(event, deps):
    lines = decode_subscription(event)
    if not lines:
        return {"sent": False, "reason": "no lines"}

    state = load_state(deps)
    now = int(deps.now())
    if now - int(state.get("lastSent", 0)) < THROTTLE_SECONDS:
        state["suppressed"] = int(state.get("suppressed", 0)) + len(lines)
        save_state(deps, state)
        return {"sent": False, "reason": "throttled", "suppressed": state["suppressed"]}

    subject, body = build_error_email(lines, int(state.get("suppressed", 0)), deps)
    deps.sns.publish(TopicArn=deps.topic_arn, Subject=subject, Message=body)
    save_state(deps, {"lastSent": now, "suppressed": 0})
    return {"sent": True, "lines": len(lines)}


# ── Daily WARN digest ──────────────────────────────────────────────────────


def run_query(deps, query, start, end):
    query_id = deps.logs.start_query(
        logGroupName=deps.log_group, startTime=start, endTime=end, queryString=query, limit=50
    )["queryId"]
    for _ in range(QUERY_MAX_POLLS):
        result = deps.logs.get_query_results(queryId=query_id)
        if result["status"] == "Complete":
            return [{f["field"]: f["value"] for f in row if f["field"] != "@ptr"} for row in result["results"]]
        if result["status"] in ("Failed", "Cancelled", "Timeout"):
            raise RuntimeError("Logs Insights query %s: %s" % (result["status"], query))
        deps.sleep(QUERY_POLL_SECONDS)
    raise RuntimeError("Logs Insights query did not finish: " + query)


def send_digest(deps):
    end = int(deps.now())
    start = end - DIGEST_WINDOW_SECONDS
    warnings = run_query(deps, WARN_QUERY, start, end)
    error_rows = run_query(deps, ERROR_COUNT_QUERY, start, end)
    errors = int(error_rows[0]["n"]) if error_rows else 0
    total = sum(int(row["n"]) for row in warnings)

    if not warnings and not errors:
        return {"sent": False, "reason": "quiet day"}

    lines = ["Ultimas 24 horas: %d avisos (WARN), %d erros (ERROR)." % (total, errors), ""]
    for row in warnings:
        lines.append("%4s x %s | %s" % (row["n"], row.get("logger_name", "?"), clip(row.get("msg", ""), 160)))
    lines += ["", "Logs: " + console_link(deps)]

    subject = "[ADCCA] Resumo diario: %d avisos, %d erros" % (total, errors)
    deps.sns.publish(TopicArn=deps.topic_arn, Subject=subject, Message="\n".join(lines))
    return {"sent": True, "warnings": total, "errors": errors}
