import { initApp } from "./app.ts";
import "./styles.css";

const root = document.querySelector<HTMLElement>("#app");
if (!root) {
  throw new Error("The app could not start.");
}

initApp(root);
