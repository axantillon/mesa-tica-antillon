import { createRoot } from "react-dom/client";

import { Confirmation } from "./confirmation.tsx";
import { PendingBasket } from "./pending-basket.tsx";
import { useOrdering } from "./use-ordering.ts";

function SavedOrdering() {
  const { state, error } = useOrdering();
  if (state?.pending) return <PendingBasket pending={state.pending} />;
  return (
    <>
      <h1>Saved ordering</h1>
      <p>
        {error
          ? "Could not open your saved ordering data."
          : "The restaurant menu is unreachable. Reconnect to see current ordering options."}
      </p>
      {state?.latestReceipt && (
        <a className="action-link" href={`/confirmation?receipt=${state.latestReceipt}`}>
          Open saved confirmation
        </a>
      )}
    </>
  );
}

const root = document.getElementById("offline-root");
if (root)
  createRoot(root).render(
    location.pathname === "/confirmation" ? <Confirmation offline /> : <SavedOrdering />,
  );
