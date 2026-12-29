import { hydrateRoot } from "react-dom/client";
import { Site } from "./screen";
import "./globals.css";
import "./portal/portal.css";
import "./portal/accounts.css";
import "./programmes.css";
const state = JSON.parse(document.getElementById("initial")!.textContent!);
hydrateRoot(document.getElementById("root")!, <Site state={state} />);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
