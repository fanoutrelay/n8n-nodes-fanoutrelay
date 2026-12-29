# n8n-nodes-fanoutrelay

Community node for [FanoutRelay](https://fanoutrelay.com): webhook router, audit logs API, and HTML-to-PDF API.

- Docs: [https://fanoutrelay.com/docs](https://fanoutrelay.com/docs)
- Pricing: [https://fanoutrelay.com/pricing](https://fanoutrelay.com/pricing)
- Support: [https://fanoutrelay.com/contact](https://fanoutrelay.com/contact)

## Installation

In n8n, open **Settings → Community Nodes**, install `n8n-nodes-fanoutrelay`, then create a **FanoutRelay API** credential with an `rk_live_` or `rk_test_` key from [https://fanoutrelay.com/app/keys](https://fanoutrelay.com/app/keys).

## Nodes

### FanoutRelay

- Event: send, ingest, list, get attempts, replay
- Endpoint: create (including the built-in test inbox), list, ping, delete
- Source: create, list, delete
- Audit Log: append, list, verify
- PDF: create, get, list, download

### FanoutRelay Trigger

Registers the n8n webhook URL as a FanoutRelay destination and can verify `X-Relay-Signature`.

## Credentials

The credential sends `Authorization: Bearer <API key>` to `https://hooks.fanoutrelay.com`.

## License

MIT © FanoutRelay
