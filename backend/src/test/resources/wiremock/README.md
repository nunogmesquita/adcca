# WireMock stubs for ifthenpay local testing

## Usage

Start WireMock with these stubs mounted:

```bash
docker run -d --name ifthenpay-mock \
  -p 8089:8080 \
  -v $(pwd)/backend/src/test/resources/wiremock:/home/wiremock \
  wiremock/wiremock:latest
```

Then configure `application-local.yaml`:

```yaml
app:
  ifthenpay:
    enabled: true
    api-base-url: http://localhost:8089
    gateway-key: test-gateway-key
    anti-phishing-key: test-apk
```

## Simulating a webhook callback

After a payment is created, simulate the ifthenpay callback by calling:

```bash
curl "http://localhost:8080/api/v1/webhooks/ifthenpay?val=45.00&oid=<orderId>&tid=mock-txn-123&apk=test-apk"
```

This will mark the invoice as PAID and trigger the receipt email.
