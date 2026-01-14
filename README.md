# vgenz-remote-signaling-server (Node.js)

Signaling server (v1) for VGENZ Remote implemented in **Node.js**.
- WebSocket signaling hub for register/connect/SDP/ICE/end/heartbeat
- Uses `ws` library (minimal dependency)
- WebRTC DataChannel protocol is locked in `prompts/PROTOCOL.md`

## Endpoints
- HTTP: `GET /health` -> `OK`
- WebSocket: `GET /ws` (upgrade)

## Run
```bash
npm install
npm start
```

Default:
- HTTP health: `http://localhost:5179/health`
- WebSocket: `ws://localhost:5179/ws`

## Sample JSON Flows

Register (Agent -> Server) then register_ok:
```json
{ "type":"register", "role":"agent", "agentType":"windows", "clientId":"123456789", "pin":"123456", "version":"0.1.0" }
{ "type":"register_ok", "connId":"...", "serverVersion":"0.1.0" }
```

Connect (Controller -> Server), incoming_request to agent, allow, then connect_ok:
```json
{ "type":"connect_request", "role":"controller", "clientId":"123456789", "pin":"123456" }
{ "type":"incoming_request", "sessionId":"uuid", "controllerConnId":"...", "clientId":"123456789" }
{ "type":"allow", "sessionId":"uuid" }
{ "type":"connect_ok", "sessionId":"uuid", "agentType":"windows" }
```

SDP relay (either side -> server -> other):
```json
{ "type":"sdp_offer", "sessionId":"uuid", "sdp":"...string..." }
{ "type":"sdp_answer", "sessionId":"uuid", "sdp":"...string..." }
```

## Quick manual test
```bash
curl http://localhost:5179/health
```
