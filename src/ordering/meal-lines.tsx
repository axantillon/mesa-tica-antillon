import { crc } from "./money.ts";
import type { AcceptedLine } from "./types.ts";

export function MealLines({
  lines,
  total,
  totalLabel,
}: {
  lines: AcceptedLine[];
  total: number;
  totalLabel: string;
}) {
  return (
    <div className="panel">
      <MealLineList lines={lines} />
      <p className="total">
        <strong>{totalLabel}</strong>
        <strong className="amount">{crc(total)}</strong>
      </p>
    </div>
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
