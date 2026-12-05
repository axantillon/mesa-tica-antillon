import { spawnSync } from "node:child_process";

import { expect } from "./browser-shift.ts";
import type { Shift } from "./shift.ts";

export function operatorCommand(
  shift: Shift,
  command: string,
  args: string[] = [],
  path = shift.path,
) {
  const env = { ...process.env };
  delete env.MESA_LUIS_PASSWORD;
  delete env.MESA_ELENA_PASSWORD;
  return spawnSync("npm", ["run", "--silent", command, "--", ...args], {
    env: {
      ...env,
      MESA_HOST: shift.config.host,
      PORT: String(shift.config.port),
      MESA_PUBLIC_ORIGIN: shift.config.origin,
      MESA_DB_PATH: path,
      TEST_SHIFT_CLOCK: shift.clock,
      NODE_OPTIONS: "--import=./tests/support/clock.ts",
    },
    encoding: "utf8",
  });
}

export function changeAvailability(shift: Shift, state: "sold-out" | "available") {
  const command = operatorCommand(shift, "menu:availability", ["chicken-casado", state]);
  expect(command.status).toBe(0);
  expect(command.stdout.trim()).toBe(
    `Chicken casado — ${state === "available" ? state : "sold out"}`,
  );
}

export function record(caseName: string, evidence: unknown) {
  console.log("OPERATIONS " + JSON.stringify({ case: caseName, evidence }));
}
