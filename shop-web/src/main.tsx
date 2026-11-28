import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "../../packages/tokens/dist/tokens.css";
import "../../packages/ui-web/src/styles/components.css";
import "./app.css";
import { App } from "./App";
import { SesionProvider } from "./sesion";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SesionProvider>
        <App />
      </SesionProvider>
    </BrowserRouter>
  </StrictMode>,
);
