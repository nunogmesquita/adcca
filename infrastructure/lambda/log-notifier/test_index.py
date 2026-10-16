import base64
import gzip
import json
import unittest

import index


class FakeSns:
    def __init__(self):
        self.published = []

    def publish(self, **kwargs):
        self.published.append(kwargs)


class FakeParameterNotFound(Exception):
    response = {"Error": {"Code": "ParameterNotFound"}}


class FakeAccessDenied(Exception):
    response = {"Error": {"Code": "AccessDeniedException"}}


class FakeSsm:
    def __init__(self, value=None, error=None):
        self.value = value
        self.error = error
        self.saved = []

    def get_parameter(self, Name):
        if self.error:
            raise self.error
        if self.value is None:
            raise FakeParameterNotFound()
        return {"Parameter": {"Value": self.value}}

    def put_parameter(self, **kwargs):
        self.saved.append(json.loads(kwargs["Value"]))
        self.value = kwargs["Value"]


class FakeLogs:
    def __init__(self, warn_rows=None, error_count=0, statuses=("Complete",)):
        self.warn_rows = warn_rows or []
        self.error_count = error_count
        self.statuses = list(statuses)
        self.queries = []

    def start_query(self, **kwargs):
        self.queries.append(kwargs["queryString"])
        return {"queryId": "q%d" % len(self.queries)}

    def get_query_results(self, queryId):
        status = self.statuses.pop(0) if len(self.statuses) > 1 else self.statuses[0]
        if status != "Complete":
            return {"status": status, "results": []}
        if queryId == "q1":
            rows = [
                [
                    {"field": "logger_name", "value": r[0]},
                    {"field": "msg", "value": r[1]},
                    {"field": "n", "value": str(r[2])},
                    {"field": "@ptr", "value": "x"},
                ]
                for r in self.warn_rows
            ]
        else:
            rows = [[{"field": "n", "value": str(self.error_count)}]] if self.error_count else []
        return {"status": "Complete", "results": rows}


ENV = {
    "TOPIC_ARN": "arn:aws:sns:eu-west-1:1:topic",
    "LOG_GROUP": "/adcca/backend",
    "STATE_PARAM": "/adcca/log-notifier/state",
    "AWS_REGION": "eu-west-1",
}


def make_deps(ssm=None, logs=None, now=10_000, sns=None):
    return index.Deps(
        sns or FakeSns(), ssm or FakeSsm(), logs or FakeLogs(), now=lambda: now, sleep=lambda s: None, env=ENV
    )


def subscription_event(*messages, message_type="DATA_MESSAGE"):
    body = {"messageType": message_type, "logEvents": [{"id": str(i), "message": m} for i, m in enumerate(messages)]}
    data = base64.b64encode(gzip.compress(json.dumps(body).encode())).decode()
    return {"awslogs": {"data": data}}


ERROR_LINE = json.dumps(
    {
        "ts": "2026-10-16T08:45:00+01:00",
        "message": "Error generating invoice for parent 42: DB error",
        "logger_name": "pt.adcca.service.InvoiceScheduler",
        "level": "ERROR",
        "flowId": "abc-123",
        "stack_trace": "\n".join("frame %d" % i for i in range(12)),
    }
)


class FormatLineTest(unittest.TestCase):
    def test_json_line_shows_logger_message_flow_id_and_a_short_stack(self):
        text = index.format_line(ERROR_LINE)
        self.assertIn("pt.adcca.service.InvoiceScheduler", text)
        self.assertIn("Error generating invoice for parent 42: DB error", text)
        self.assertIn("flowId: abc-123", text)
        self.assertIn("frame 7", text)
        self.assertNotIn("frame 8", text)
        self.assertIn("(4 more lines)", text)

    def test_plain_text_line_is_passed_through(self):
        self.assertEqual("not json at all", index.format_line("not json at all"))

    def test_json_that_is_not_an_object_is_passed_through(self):
        self.assertEqual("[1, 2]", index.format_line("[1, 2]"))

    def test_long_message_is_clipped(self):
        line = json.dumps({"message": "x" * 1000})
        self.assertLessEqual(len(index.format_line(line)), index.MAX_TEXT + 5)


class NotifyErrorsTest(unittest.TestCase):
    def test_first_error_is_emailed_and_state_recorded(self):
        deps = make_deps()
        result = index.handle(subscription_event(ERROR_LINE), deps)

        self.assertTrue(result["sent"])
        self.assertEqual(1, len(deps.sns.published))
        mail = deps.sns.published[0]
        self.assertEqual("[ADCCA] 1 erro no backend", mail["Subject"])
        self.assertEqual(ENV["TOPIC_ARN"], mail["TopicArn"])
        self.assertIn("flowId: abc-123", mail["Message"])
        self.assertIn("$252Fadcca$252Fbackend", mail["Message"])
        self.assertEqual([{"lastSent": 10_000, "suppressed": 0}], deps.ssm.saved)

    def test_subject_is_plain_ascii_and_plural(self):
        deps = make_deps()
        index.handle(subscription_event(ERROR_LINE, ERROR_LINE, ERROR_LINE), deps)
        subject = deps.sns.published[0]["Subject"]
        self.assertEqual("[ADCCA] 3 erros no backend", subject)
        subject.encode("ascii")

    def test_errors_inside_the_window_are_counted_not_sent(self):
        ssm = FakeSsm(json.dumps({"lastSent": 9_900, "suppressed": 2}))
        deps = make_deps(ssm=ssm)
        result = index.handle(subscription_event(ERROR_LINE, ERROR_LINE), deps)

        self.assertFalse(result["sent"])
        self.assertEqual([], deps.sns.published)
        self.assertEqual([{"lastSent": 9_900, "suppressed": 4}], ssm.saved)

    def test_next_email_after_the_window_reports_the_suppressed_count(self):
        ssm = FakeSsm(json.dumps({"lastSent": 9_000, "suppressed": 5}))
        deps = make_deps(ssm=ssm, now=9_000 + index.THROTTLE_SECONDS)
        index.handle(subscription_event(ERROR_LINE), deps)

        self.assertIn("5 erros adicionais", deps.sns.published[0]["Message"])
        self.assertEqual([{"lastSent": 9_300, "suppressed": 0}], ssm.saved)

    def test_one_email_is_capped_at_max_lines(self):
        deps = make_deps()
        index.handle(subscription_event(*([ERROR_LINE] * 30)), deps)
        mail = deps.sns.published[0]
        self.assertEqual("[ADCCA] 30 erros no backend", mail["Subject"])
        self.assertIn("10 linhas omitidas", mail["Message"])
        self.assertEqual(index.MAX_LINES, mail["Message"].count("Error generating invoice"))

    def test_control_messages_send_nothing(self):
        deps = make_deps()
        result = index.handle(subscription_event(message_type="CONTROL_MESSAGE"), deps)
        self.assertFalse(result["sent"])
        self.assertEqual([], deps.sns.published)
        self.assertEqual([], deps.ssm.saved)

    def test_other_parameter_store_errors_propagate(self):
        deps = make_deps(ssm=FakeSsm(error=FakeAccessDenied()))
        with self.assertRaises(FakeAccessDenied):
            index.handle(subscription_event(ERROR_LINE), deps)
        self.assertEqual([], deps.sns.published)

    def test_a_failed_publish_does_not_start_the_throttle_window(self):
        class BrokenSns:
            def publish(self, **kwargs):
                raise RuntimeError("sns down")

        deps = make_deps(sns=BrokenSns())
        with self.assertRaises(RuntimeError):
            index.handle(subscription_event(ERROR_LINE), deps)
        self.assertEqual([], deps.ssm.saved)


class DigestTest(unittest.TestCase):
    def test_quiet_day_sends_nothing(self):
        deps = make_deps()
        result = index.handle({"mode": "digest"}, deps)
        self.assertEqual({"sent": False, "reason": "quiet day"}, result)
        self.assertEqual([], deps.sns.published)

    def test_digest_lists_warnings_grouped_with_counts(self):
        logs = FakeLogs(
            warn_rows=[("pt.adcca.web.ClientErrorController", "CLIENT_ERROR TypeError", 7), ("pt.adcca.X", "other", 2)],
            error_count=1,
        )
        deps = make_deps(logs=logs)
        result = index.handle({"mode": "digest"}, deps)

        self.assertEqual({"sent": True, "warnings": 9, "errors": 1}, result)
        mail = deps.sns.published[0]
        self.assertEqual("[ADCCA] Resumo diario: 9 avisos, 1 erros", mail["Subject"])
        self.assertIn("7 x pt.adcca.web.ClientErrorController | CLIENT_ERROR TypeError", mail["Message"])
        mail["Subject"].encode("ascii")

    def test_errors_alone_are_enough_to_send(self):
        deps = make_deps(logs=FakeLogs(error_count=3))
        self.assertTrue(index.handle({"mode": "digest"}, deps)["sent"])

    def test_digest_queries_the_last_24_hours(self):
        logs = FakeLogs()
        calls = []
        original = logs.start_query

        def spy(**kwargs):
            calls.append((kwargs["startTime"], kwargs["endTime"], kwargs["logGroupName"]))
            return original(**kwargs)

        logs.start_query = spy
        index.handle({"mode": "digest"}, make_deps(logs=logs, now=200_000))
        self.assertEqual((200_000 - 86_400, 200_000, "/adcca/backend"), calls[0])

    def test_running_query_is_polled_until_complete(self):
        logs = FakeLogs(error_count=1, statuses=("Running", "Running", "Complete"))
        self.assertTrue(index.handle({"mode": "digest"}, make_deps(logs=logs))["sent"])

    def test_failed_query_raises(self):
        deps = make_deps(logs=FakeLogs(statuses=("Failed",)))
        with self.assertRaises(RuntimeError):
            index.handle({"mode": "digest"}, deps)

    def test_query_that_never_finishes_raises(self):
        deps = make_deps(logs=FakeLogs(statuses=("Running",)))
        with self.assertRaises(RuntimeError):
            index.handle({"mode": "digest"}, deps)


if __name__ == "__main__":
    unittest.main()
