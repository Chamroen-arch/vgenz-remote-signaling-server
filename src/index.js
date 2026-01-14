import { PORT } from "./config.js";
import { SessionStore } from "./sessionStore.js";
import { Router } from "./router.js";
import { createServer } from "./wsServer.js";

const store = new SessionStore();
const router = new Router(store);

createServer({ router, store, port: PORT });
