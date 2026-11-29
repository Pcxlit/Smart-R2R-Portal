import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./lib/auth.jsx";
import { MetaProvider } from "./lib/meta.jsx";
import { ToastProvider } from "./lib/toast.jsx";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/pages.css";
import "./styles/exploded.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <MetaProvider>
          <ToastProvider>
            <App />
          </ToastProvider>
        </MetaProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
