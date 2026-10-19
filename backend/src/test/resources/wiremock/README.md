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
    mb-key: test-mb-key
    mbway-key: test-mbway-key
    backoffice-key: test-backoffice-key
    gateway-key: test-gateway-key
    anti-phishing-key: test-apk
```

The stubs mirror the real responses seen on the live API:

- `POST /multibanco/reference/init` returns a fixed Multibanco entity and reference.
- `POST /gateway/pinpay/{key}` returns an MB WAY Pay By Link (`RedirectUrl`).

Both return the same values for every call, so two invoices share one reference locally.

## Simulating a webhook callback

After an invoice is sent, a payment is simulated by calling the callback with the instrument's
order id (see `ifthenpay_transactions.order_id`) and the amount it was issued for:

```bash
curl "http://localhost:8080/api/v1/webhooks/ifthenpay?key=test-apk&orderId=<orderId>&amount=45.00&requestId=mock-1&payment_datetime=16-10-2026%2010:30:00&payment_method=MB"
```

This marks the invoice as PAID and triggers the receipt email. Calling it again for the other
instrument of the same invoice adds the amount to the parent's credit instead.
