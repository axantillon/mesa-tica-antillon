import { parentPort } from "node:worker_threads";

import "./clock.ts";
import { writeTicket } from "./staff-route.ts";

type Work = { id: string; cookie: string; body: object; signal: SharedArrayBuffer };
const port = parentPort;
if (!port) throw new Error("Test writer needs a parent");
port.on("message", async ({ id, cookie, body, signal }: Work) => {
  const barrier = new Int32Array(signal);
  port.postMessage("ready");
  Atomics.wait(barrier, 0, 0);
  const reply = await writeTicket(id, cookie, body);
  port.postMessage({ status: reply.status, body: await reply.json() });
});
