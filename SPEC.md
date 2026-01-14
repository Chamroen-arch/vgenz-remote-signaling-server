# Signaling Server Spec (v1, Node.js)

## Goals
- WebSocket signaling hub for:
  - register
  - connect_request / incoming_request
  - allow / deny
  - sdp_offer / sdp_answer
  - ice
  - end
  - heartbeat
- Deterministic, debug-friendly, in-memory only (v1)

## Protocol note
`prompts/PROTOCOL.md` is the single source of truth for WebRTC DataChannels (`control`, `file`).
This repo defines only **signaling** message shapes and routing rules.

## Endpoints
- HTTP: `GET /health` -> `OK`
- WebSocket: `GET /ws` (upgrade)

## Message shapes (JSON)

### register (Agent -> Server)
```json
{ "type":"register", "role":"agent", "agentType":"windows|android", "clientId":"123456789", "pin":"123456", "version":"0.1.0" }
```

### register_ok (Server -> Agent)
```json
{ "type":"register_ok", "connId":"...", "serverVersion":"0.1.0" }
```

### connect_request (Controller -> Server)
```json
{ "type":"connect_request", "role":"controller", "clientId":"123456789", "pin":"123456" }
```

### incoming_request (Server -> Agent)
```json
{ "type":"incoming_request", "sessionId":"uuid", "controllerConnId":"...", "clientId":"123456789" }
```

### allow / deny (Agent -> Server)
```json
{ "type":"allow", "sessionId":"uuid" }
{ "type":"deny",  "sessionId":"uuid", "reason":"user_declined" }
```

### connect_ok / connect_error (Server -> Controller)
```json
{ "type":"connect_ok", "sessionId":"uuid", "agentType":"windows|android" }
{ "type":"connect_error", "reason":"not_found|pin_mismatch|agent_busy|denied" }
```

### sdp_offer / sdp_answer (Either -> Server -> Other)
```json
{ "type":"sdp_offer",  "sessionId":"uuid", "sdp":"...string..." }
{ "type":"sdp_answer", "sessionId":"uuid", "sdp":"...string..." }
```

### ice (Either -> Server -> Other)
```json
{ "type":"ice", "sessionId":"uuid", "candidate":"...json-or-string..." }
```

### end (Either -> Server -> Other)
```json
{ "type":"end", "sessionId":"uuid", "reason":"user_end|timeout|error" }
```

### heartbeat (Either -> Server)
```json
{ "type":"heartbeat", "ts": 1234567890 }
```

## Routing rules (v1)
- One active session per agent connection.
- Server stores last registered pin per clientId and compares to connect_request pin.
- On allow: relay SDP/ICE both directions by sessionId.
- On deny/end/disconnect: clear session and notify the other party with `end`.

## Logging & Security (v1)
- Do not log raw SDP unless config `LOG_SDP=true`
- Best-effort per-conn rate limiting (drop and log)

## LOCKED FILE TREE (MUST FOLLOW)

Repository root:
- README.md
- SPEC.md
- CHECKLIST.md
- package.json
- prompts/
  - RULES.md
  - PROTOCOL.md
  - step-00-bootstrap.txt
  - step-01-ws-core.txt
  - step-02-routing-sessions.txt
  - step-03-hardening-logging.txt
  - step-04-docs-checklist.txt
- src/
  - index.js
  - config.js
  - messages.js
  - sessionStore.js
  - router.js
  - wsServer.js
  - log.js

