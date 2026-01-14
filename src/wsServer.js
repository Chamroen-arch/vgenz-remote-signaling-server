import http from "http";
import { WebSocketServer } from "ws";
import { log } from "./log.js";
import { RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "./config.js";

export function createServer({ router, store, port }) {
  const server = http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("OK");
      return;
    }
    // For non-upgrade HTTP requests
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not Found");
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/ws") {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws) => {
    const connId = crypto.randomUUID();
    store.connById.set(connId, { role: null, clientId: null, agentType: null, sessionId: null, pin: null });

    log("[ws] connected", connId);

    ws.on("message", (data, isBinary) => {
      if (isBinary) return; // JSON only
      if (isRateLimited(store, connId)) {
        log("[ws] rate_limited", connId);
        return;
      }
      const text = data.toString("utf8");
      let obj = null;
      try { obj = JSON.parse(text); } catch { log("[ws] invalid json", connId); return; }
      const type = typeof obj?.type === "string" ? obj.type : "unknown";
      log("[ws] message", connId, type);
      router.handle(connId, ws, obj);
    });

    ws.on("close", () => {
      log("[ws] closed", connId);
      router.onDisconnect(connId);
      store.connById.delete(connId);
    });

    ws.on("error", (err) => log("[ws] error", connId, err?.message || err));
  });

  server.listen(port, "0.0.0.0", () => {
    log("[http] listening", port, "health=/health", "ws=/ws");
  });

  return { server, wss };
}

function isRateLimited(store, connId) {
  const now = Date.now();
  const entry = store.rateByConnId.get(connId) || { count: 0, windowStart: now };
  if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    entry.count = 0;
    entry.windowStart = now;
  }
  entry.count += 1;
  store.rateByConnId.set(connId, entry);
  return entry.count > RATE_LIMIT_MAX;
}
