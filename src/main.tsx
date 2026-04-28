import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

async function bootstrap(): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isTauri = typeof window !== "undefined" && (window as any).__TAURI_IPC__;
  if (!isTauri) {
    await import("./mockShim");
  }
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap();
