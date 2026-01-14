# Signaling Server Checklist (v1, Node.js)

- [ ] npm install works
- [ ] npm start runs server
- [ ] GET /health -> OK
- [ ] WS /ws accepts connections
- [ ] Invalid JSON ignored safely (no crash)
- [ ] Agent register -> register_ok
- [ ] Controller connect_request -> incoming_request to agent
- [ ] allow -> connect_ok
- [ ] deny -> connect_error denied
- [ ] Relay sdp_offer/sdp_answer/ice by sessionId
- [ ] end clears session and notifies other side
- [ ] Disconnect cleanup works
- [ ] Disconnect triggers end to peer (reason=disconnect)
- [ ] Rate limiting drops spam (drop + log)
