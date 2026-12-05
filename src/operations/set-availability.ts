import { setAvailability } from "../restaurant/availability.ts";

const args = process.argv.slice(2);
const [dishId, state] = args;
try {
  if (args.length !== 2 || !dishId || (state !== "sold-out" && state !== "available")) {
    throw new Error(
      "Use sold-out or available: npm run menu:availability -- chicken-casado sold-out",
    );
  }

  let name: ReturnType<typeof setAvailability>;
  try {
    name = setAvailability(dishId, state === "available");
  } catch {
    throw new Error(
      "Availability could not be confirmed. Run npm run db:status to check storage. Retry the same setting.",
    );
  }
  if (!name) throw new Error("Unknown dish. Use a dish ID from the operator instructions.");
  console.log(`${name} — ${state === "sold-out" ? "sold out" : "available"}`);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
