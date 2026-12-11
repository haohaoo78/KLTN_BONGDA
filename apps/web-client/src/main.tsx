import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { DemoOperationGate } from "./components/DemoOperationGate";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DemoOperationGate><App /></DemoOperationGate>
  </StrictMode>,
);
