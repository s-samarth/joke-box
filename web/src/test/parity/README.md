# Parity cases

Rules that JokeBox works out twice, once on the server and once in the browser (so the app is
right offline), each with one list of cases that **both** sides must pass:

| Cases | Server | Browser |
|---|---|---|
| `status-changes.json` | `app/connector/status_change.py` | `sideOf`, `changeAt` in `features/sets/beats.ts` |
| `running-order.json` | `items_from`, `beat_seconds` in `app/services/set_beats.py` | `flatItems`, `beatTotal` in `features/sets/beats.ts` |
| `cluster-leads.json` | `settle` in `app/services/clusters.py` | `leadOf` in `features/jokes/cluster/lead.ts` |

The server reads them in `tests/test_parity_cases.py`, the browser in `parity.test.ts`. To
change a rule, change the case here first: then both sides fail until both are changed.
All the material here is made up.
