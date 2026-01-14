export function getType(obj) {
  if (!obj || typeof obj !== "object") return null;
  const t = obj.type;
  return typeof t === "string" ? t : null;
}

export function isRegister(msg) {
  return msg?.role === "agent" && typeof msg?.clientId === "string" && typeof msg?.pin === "string";
}

export function isConnectRequest(msg) {
  return msg?.role === "controller" && typeof msg?.clientId === "string" && typeof msg?.pin === "string";
}

export function isAllow(msg) {
  return typeof msg?.sessionId === "string";
}

export function isDeny(msg) {
  return typeof msg?.sessionId === "string";
}

export function isSdp(msg) {
  return typeof msg?.sessionId === "string" && typeof msg?.sdp === "string";
}

export function isIce(msg) {
  return typeof msg?.sessionId === "string" && typeof msg?.candidate !== "undefined";
}

export function isEnd(msg) {
  return typeof msg?.sessionId === "string";
}
