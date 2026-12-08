import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import { ErpProvider } from "./store/ErpStore";
import { ToastProvider } from "./components/ui/Toast";
import "./styles/index.css";

const basename = import.meta.env.BASE_URL.replace(/\/$/, "");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={basename || undefined}>
      <ToastProvider>
        <ErpProvider>
          <App />
        </ErpProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
