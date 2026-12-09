import { crc } from "./money.ts";
import type { AcceptedLine } from "./types.ts";

export function MealLines({
  title,
  lines,
  total,
  totalLabel,
}: {
  title: string;
  lines: AcceptedLine[];
  total: number;
  totalLabel: string;
}) {
  return (
    <section className="review-meal status-meal" aria-labelledby="status-meal-heading">
      <h2 id="status-meal-heading">{title}</h2>
      <MealLineList lines={lines} />
      <p className="total">
        <strong>{totalLabel}</strong>
        <strong className="amount">{crc(total)}</strong>
      </p>
    </section>
  );
}

export function MealLineList({ lines }: { lines: AcceptedLine[] }) {
  return (
    <ul className="lines" aria-label="Meal">
      {lines.map((line, index) => (
        <li key={`${index}-${line.name}`}>
          <div>
            <strong>{line.name}</strong>
            <p className="amount">
              {line.quantity} × {crc(line.unitCRC)}
            </p>
          </div>
          <strong className="amount">{crc(line.subtotalCRC)}</strong>
        </li>
      ))}
    </ul>
  );
}
