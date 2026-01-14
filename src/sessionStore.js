export class SessionStore {
  constructor() {
    this.agentByClientId = new Map(); // clientId -> { connId, ws, agentType, pin }
    this.connById = new Map();        // connId -> { role, clientId, agentType, sessionId, pin }
    this.sessionById = new Map();     // sessionId -> { agentConnId, controllerConnId, agentType, pin, state }
    this.rateByConnId = new Map();    // connId -> { count, windowStart }
  }

  registerAgent({ connId, ws, clientId, agentType, pin }) {
    this.agentByClientId.set(clientId, { connId, ws, agentType, pin });
    const state = this.connById.get(connId) || {};
    this.connById.set(connId, { ...state, role: "agent", clientId, agentType, pin });
  }

  registerController({ connId, ws, clientId, pin }) {
    const state = this.connById.get(connId) || {};
    this.connById.set(connId, { ...state, role: "controller", clientId, pin });
    return { connId, ws, clientId, pin };
  }

  getAgent(clientId) {
    return this.agentByClientId.get(clientId);
  }

  createSession({ sessionId, agentConnId, controllerConnId, agentType, pin }) {
    this.sessionById.set(sessionId, {
      agentConnId,
      controllerConnId,
      agentType,
      pin,
      state: "pending",
    });
    const agentState = this.connById.get(agentConnId) || {};
    const controllerState = this.connById.get(controllerConnId) || {};
    this.connById.set(agentConnId, { ...agentState, sessionId });
    this.connById.set(controllerConnId, { ...controllerState, sessionId });
  }

  getSession(sessionId) {
    return this.sessionById.get(sessionId);
  }

  updateSessionState(sessionId, state) {
    const session = this.sessionById.get(sessionId);
    if (session) {
      session.state = state;
    }
  }

  clearSession(sessionId) {
    const session = this.sessionById.get(sessionId);
    if (!session) return null;
    this.sessionById.delete(sessionId);
    const agentState = this.connById.get(session.agentConnId);
    if (agentState) {
      this.connById.set(session.agentConnId, { ...agentState, sessionId: null });
    }
    const controllerState = this.connById.get(session.controllerConnId);
    if (controllerState) {
      this.connById.set(session.controllerConnId, { ...controllerState, sessionId: null });
    }
    return session;
  }

  removeConnection(connId) {
    const state = this.connById.get(connId);
    this.connById.delete(connId);
    this.rateByConnId.delete(connId);
    if (state?.role === "agent" && state.clientId) {
      const agent = this.agentByClientId.get(state.clientId);
      if (agent?.connId === connId) {
        this.agentByClientId.delete(state.clientId);
      }
    }
    return state;
  }
}
