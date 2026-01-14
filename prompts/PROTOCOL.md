# VGENZ Remote – Unified Protocol Specification (v1)

This document defines the SINGLE, SHARED protocol used by:
- Windows Agent (C#)
- Android Agent (Java)
- Web Controller (Browser / React)

All implementations MUST follow this document exactly.
No platform-specific protocol variants are allowed.

If a capability is not supported on a platform, it MUST be disabled via `caps`,
NOT by changing message formats.

------------------------------------------------------------
VERSION
------------------------------------------------------------
Protocol Version: 1.0  
File Max Size: 2GB (2147483648 bytes)  
Chunk Size: 64KB (65536 bytes)

------------------------------------------------------------
TRANSPORT OVERVIEW
------------------------------------------------------------
Signaling:
- WebSocket (or equivalent)
- Used ONLY for:
  - register
  - connect_request / incoming_request
  - SDP / ICE exchange
  - end
  - heartbeat

Media & Control:
- WebRTC
- DataChannels:
  - "control"  (JSON only)
  - "file"     (JSON control + binary chunks)

------------------------------------------------------------
META & CAPABILITIES (MANDATORY)
------------------------------------------------------------
After WebRTC connection is established and the "control" DataChannel is open,
the AGENT MUST immediately send a META message.

### Meta Message (Agent → Web)
```json
{
  "t": "meta",
  "agentType": "windows | android",
  "version": "0.1.0",
  "screenW": 1920,
  "screenH": 1080,
  "rotation": 0,
  "caps": {
    "control": true,
    "scroll": true,
    "keyboardText": true,
    "keyboardKeys": ["enter", "backspace"],
    "fileTransfer": true,
    "fileMaxBytes": 2147483648,
    "uacControl": true,
    "multiMonitor": false
  }
}
```

### Capability Rules
- Web UI MUST adapt based on `caps`
- If a feature is unsupported:
  - Set `caps.<feature> = false`
  - DO NOT invent new messages
  - DO NOT omit required fields
- v1 defaults:
  - `multiMonitor = false`
  - `fileTransfer = true` (Windows & Android)
  - `fileMaxBytes = 2147483648`

------------------------------------------------------------
CONTROL CHANNEL ("control")
------------------------------------------------------------
DataChannel name: **"control"**  
Payload: **JSON only**

### Pointer Events (Web → Agent)
Coordinates are normalized (0.0 – 1.0).

```json
{ "t": "down", "x": 0.42, "y": 0.31, "id": 1, "ts": 123 }
{ "t": "move", "x": 0.45, "y": 0.35, "id": 1, "ts": 140 }
{ "t": "up",   "x": 0.45, "y": 0.35, "id": 1, "ts": 180 }
```

Rules:
- Only pointer `id = 1` is required in v1
- Agent MUST convert normalized coordinates → screen pixels

### Scroll
```json
{ "t": "scroll", "dy": -0.12, "ts": 200 }
```
- `dy` is normalized relative to viewport height

### Keyboard
```json
{ "t": "key", "kind": "text", "text": "hello" }
{ "t": "key", "kind": "enter" }
{ "t": "key", "kind": "backspace" }
```

Rules:
- Unicode text MUST be supported
- If unsupported, agent MUST ignore safely (no crash)

------------------------------------------------------------
FILE TRANSFER (DataChannel "file")
------------------------------------------------------------
DataChannel name: **"file"**

Two-way transfer is REQUIRED:
- Web → Agent
- Agent → Web

### File Size
- Max per file: **2GB**
- MUST be enforced by BOTH sender and receiver

------------------------------------------------------------
FILE CONTROL MESSAGES (JSON)
------------------------------------------------------------

### Offer
```json
{
  "type": "file_offer",
  "transferId": "uuid",
  "name": "example.zip",
  "size": 123456,
  "sha256": "hex-string",
  "direction": "to_agent | to_web"
}
```

### Accept / Reject
```json
{ "type": "file_accept", "transferId": "uuid", "saveName": "example.zip" }
{ "type": "file_reject", "transferId": "uuid", "reason": "user_declined" }
```

### Progress / Complete / Cancel
```json
{ "type": "file_progress", "transferId": "uuid", "receivedBytes": 65536 }
{ "type": "file_complete", "transferId": "uuid", "ok": true }
{ "type": "file_cancel", "transferId": "uuid", "reason": "user_cancel" }
```

------------------------------------------------------------
FILE DATA (BINARY CHUNKS)
------------------------------------------------------------
Binary frames are sent on the **"file"** DataChannel.

### Binary Frame Format (MANDATORY)
```
[16 bytes] transferId (UUID, raw bytes)
[4 bytes ] seq (uint32, little-endian)
[<=65536 bytes] payload
```

Rules:
- Chunk payload MUST be ≤ 65536 bytes
- Chunks MUST be written to disk/stream incrementally
- Entire file MUST NOT be buffered in RAM
- SHA-256 MUST be verified after completion

------------------------------------------------------------
FLOW CONTROL
------------------------------------------------------------
Sender MUST implement backpressure:

Web:
- Use `RTCDataChannel.bufferedAmount`
- Pause sending above a threshold (e.g. 8MB)
- Resume when below a lower threshold (e.g. 4MB)

Agent:
- Use internal queue
- Apply async backoff / blocking writes
- MUST NOT allocate unbounded memory

------------------------------------------------------------
SECURITY & UX RULES
------------------------------------------------------------
- Receiver MUST explicitly **Accept** or **Reject** every file
- User MUST choose save location:
  - Windows: SaveFileDialog
  - Android: Storage Access Framework (SAF)
  - Web: Browser download
- On checksum mismatch:
  - Mark transfer as failed
  - Notify user
  - Delete partial file if possible

------------------------------------------------------------
ERROR HANDLING
------------------------------------------------------------
- Invalid messages MUST be ignored safely
- Out-of-range coordinates MUST be ignored
- Protocol violations MUST be logged
- Session MUST NOT crash due to malformed input

------------------------------------------------------------
NON-GOALS (v1)
------------------------------------------------------------
- Resume interrupted file transfers
- Multi-monitor support
- Clipboard sync
- File preview

------------------------------------------------------------
PROTOCOL LOCK
------------------------------------------------------------
This file is the SINGLE SOURCE OF TRUTH.

All repos MUST:
- Copy this file verbatim to `prompts/PROTOCOL.md`
- Reference it from SPEC.md
- Follow it exactly in implementation

Any protocol change requires:
- Protocol version bump
- Update in ALL repos simultaneously
