import {
  getType,
  isAllow,
  isConnectRequest,
  isDeny,
  isEnd,
  isIce,
  isRegister,
  isSdp,
} from "./messages.js";
import { log } from "./log.js";
import { LOG_SDP, SERVER_VERSION } from "./config.js";

export class Router {
  constructor(store) {
    this.store = store;
  }

  handle(connId, ws, msg) {
    const type = getType(msg);
    if (!type) {
      log("[router] missing type", connId);
      return;
    }

    switch (type) {
      case "register":
        this.handleRegister(connId, ws, msg);
        break;
      case "connect_request":
        this.handleConnectRequest(connId, ws, msg);
        break;
      case "allow":
        this.handleAllow(connId, msg);
        break;
      case "deny":
        this.handleDeny(connId, msg);
        break;
      case "sdp_offer":
      case "sdp_answer":
        this.handleSdp(connId, msg);
        break;
      case "ice":
        this.handleIce(connId, msg);
        break;
      case "end":
        this.handleEnd(connId, msg, "user_end");
        break;
      case "heartbeat":
        // no-op for v1
        break;
      default:
        log("[router] unknown type", type, "connId=", connId);
        break;
    }
  }

  onDisconnect(connId) {
    const state = this.store.removeConnection(connId);
    if (state?.sessionId) {
      const session = this.store.getSession(state.sessionId);
      if (session) {
        const otherConnId =
          session.agentConnId === connId ? session.controllerConnId : session.agentConnId;
        const otherState = this.store.connById.get(otherConnId);
        if (otherState?.ws) {
          this.send(otherState.ws, { type: "end", sessionId: state.sessionId, reason: "disconnect" });
        }
        this.store.clearSession(state.sessionId);
      }
    }
    log("[router] disconnect", connId);
  }

  safeLogSdp(label, sdp) {
    if (LOG_SDP) log(label, sdp);
    else log(label, "[SDP omitted]");
  }

  handleRegister(connId, ws, msg) {
    if (!isRegister(msg)) {
      log("[router] invalid register", connId);
      return;
    }
    this.store.registerAgent({
      connId,
      ws,
      clientId: msg.clientId,
      agentType: msg.agentType ?? "windows",
      pin: msg.pin,
    });
    this.send(ws, { type: "register_ok", connId, serverVersion: SERVER_VERSION });
  }

  handleConnectRequest(connId, ws, msg) {
    if (!isConnectRequest(msg)) {
      log("[router] invalid connect_request", connId);
      return;
    }
    this.store.registerController({ connId, ws, clientId: msg.clientId, pin: msg.pin });
    const agent = this.store.getAgent(msg.clientId);
    if (!agent) {
      this.send(ws, { type: "connect_error", reason: "not_found" });
      return;
    }
    if (agent.pin !== msg.pin) {
      this.send(ws, { type: "connect_error", reason: "pin_mismatch" });
      return;
    }

    const agentConnState = this.store.connById.get(agent.connId);
    if (agentConnState?.sessionId) {
      this.send(ws, { type: "connect_error", reason: "agent_busy" });
      return;
    }

    const sessionId = crypto.randomUUID();
    this.store.createSession({
      sessionId,
      agentConnId: agent.connId,
      controllerConnId: connId,
      agentType: agent.agentType,
      pin: agent.pin,
    });
    this.send(agent.ws, {
      type: "incoming_request",
      sessionId,
      controllerConnId: connId,
      clientId: msg.clientId,
    });
  }

  handleAllow(connId, msg) {
    if (!isAllow(msg)) {
      log("[router] invalid allow", connId);
      return;
    }
    const session = this.store.getSession(msg.sessionId);
    if (!session || session.agentConnId !== connId) return;
    const controllerState = this.store.connById.get(session.controllerConnId);
    if (controllerState?.ws) {
      this.send(controllerState.ws, {
        type: "connect_ok",
        sessionId: msg.sessionId,
        agentType: session.agentType,
      });
    }
    this.store.updateSessionState(msg.sessionId, "connected");
  }

  handleDeny(connId, msg) {
    if (!isDeny(msg)) {
      log("[router] invalid deny", connId);
      return;
    }
    const session = this.store.getSession(msg.sessionId);
    if (!session || session.agentConnId !== connId) return;
    const controllerState = this.store.connById.get(session.controllerConnId);
    if (controllerState?.ws) {
      this.send(controllerState.ws, { type: "connect_error", reason: "denied" });
    }
    this.store.clearSession(msg.sessionId);
  }

  handleSdp(connId, msg) {
    if (!isSdp(msg)) {
      log("[router] invalid sdp", connId);
      return;
    }
    const session = this.store.getSession(msg.sessionId);
    if (!session) return;
    const targetConnId =
      session.agentConnId === connId ? session.controllerConnId : session.agentConnId;
    const targetState = this.store.connById.get(targetConnId);
    if (targetState?.ws) {
      this.safeLogSdp("[router] relay sdp", msg.sdp);
      this.send(targetState.ws, msg);
    }
  }

  handleIce(connId, msg) {
    if (!isIce(msg)) {
      log("[router] invalid ice", connId);
      return;
    }
    const session = this.store.getSession(msg.sessionId);
    if (!session) return;
    const targetConnId =
      session.agentConnId === connId ? session.controllerConnId : session.agentConnId;
    const targetState = this.store.connById.get(targetConnId);
    if (targetState?.ws) {
      this.send(targetState.ws, msg);
    }
  }

  handleEnd(connId, msg, reason) {
    if (!isEnd(msg)) {
      log("[router] invalid end", connId);
      return;
    }
    const session = this.store.getSession(msg.sessionId);
    if (!session) return;
    const targetConnId =
      session.agentConnId === connId ? session.controllerConnId : session.agentConnId;
    const targetState = this.store.connById.get(targetConnId);
    if (targetState?.ws) {
      this.send(targetState.ws, {
        type: "end",
        sessionId: msg.sessionId,
        reason: msg.reason || reason,
      });
    }
    this.store.clearSession(msg.sessionId);
  }

  send(ws, obj) {
    try {
      ws.send(JSON.stringify(obj));
    } catch (err) {
      log("[router] send error", err?.message || err);
    }
  }
}
