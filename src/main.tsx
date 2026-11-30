import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/source-serif-4/opsz.css";
import "@fontsource-variable/source-serif-4/opsz-italic.css";
import "@fontsource-variable/estedad";
import "./index.css";
import App from "./App";
import { Toast } from "./components/Toast";

// The same page serves the track popup window (?toast).
const isToast = new URLSearchParams(window.location.search).has("toast");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isToast ? <Toast /> : <App />}
  </React.StrictMode>,
);
