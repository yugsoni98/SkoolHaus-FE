// The app as the browser starts it, for the emulated run (see run.mjs).
import { createRoot } from "react-dom/client";
import App from "../../src/App";

export function mount(): void {
  createRoot(document.getElementById("root")!).render(<App />);
}
