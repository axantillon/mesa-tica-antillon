import { DatabaseSync } from "node:sqlite";
import { parentPort } from "node:worker_threads";

import "./clock.ts";
import { writeTicket } from "./staff-route.ts";

type Work = {
  id: string;
  cookie: string;
  body: object;
  signal: SharedArrayBuffer;
  observeWriteLock?: boolean;
};
const port = parentPort;
if (!port) throw new Error("Test writer needs a parent");
port.on("message", async ({ id, cookie, body, signal, observeWriteLock }: Work) => {
  const barrier = new Int32Array(signal);
  port.postMessage("ready");
  Atomics.wait(barrier, 0, 0);
  const exec = DatabaseSync.prototype.exec;
  if (observeWriteLock) {
    DatabaseSync.prototype.exec = function (sql: string) {
      exec.call(this, sql);
      if (sql === "BEGIN IMMEDIATE") {
        Atomics.store(barrier, 0, 2);
        Atomics.notify(barrier, 0);
      }
    };
  }
  try {
    const reply = await writeTicket(id, cookie, body);
    port.postMessage({ status: reply.status, body: await reply.json() });
  } finally {
    DatabaseSync.prototype.exec = exec;
  }
});
