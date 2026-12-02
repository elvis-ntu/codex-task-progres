# Branch consolidation

Source integration on 2026-12-02. The main branch is the single installation and development source.

- Current Web Chat extension and Windows supervisor: `8d12d596574156eabb7984929920c06e3af0ef8b` (v0.3.5). Keep its composer panel, pairing, tests and Windows management scripts.
- Mobile viewer and live MCP relay: `5c9fb77b1db3d8a6c124e48f2ff8c4ecf3951c91`. Preserve the report tool and /progress-state contract, add the read-only viewer, mobile UI and its tests. The Windows supervisor's relay health check uses /progress-state (401 without a capability), which remains supported. Mobile preview still requires secured deployment and physical-device acceptance.
- Earlier composer v0.3.1/v0.3.2, native sidebar experiment and alternate Windows supervisor are historical implementations. Keep their commits reachable through merge parents; do not reintroduce conflicting old code or present these as current installation choices.
- Existing main's product gallery and bilingual installation guides were retained; old branch links changed to main. Test scripts combine the web/CLI suite and mobile server tests. 

The original branches had separately reported test results. This integration has not yet been executed in a clean checkout or verified on real Windows, ChatGPT or iPhone; run npm ci, npm test, npm run test:mobile:browser and the Windows tests before asserting a new verified release.
