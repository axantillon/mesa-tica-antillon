import { readFileSync } from "node:fs";

// Loaded only in isolated tests, including the production server span.
const RealDate = Date;
globalThis.Date = new Proxy(RealDate, {
  construct(target, args, newTarget) {
    const clock = process.env.TEST_SHIFT_CLOCK;
    return Reflect.construct(
      target,
      !args.length && clock ? [readFileSync(clock, "utf8")] : args,
      newTarget,
    );
  },
});
