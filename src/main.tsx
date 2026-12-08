import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import { ErpProvider } from "./store/ErpStore";
import "./styles/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ErpProvider>
        <App />
      </ErpProvider>
    </BrowserRouter>
  </StrictMode>,
);
