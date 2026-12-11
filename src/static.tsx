import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getStaticRouter } from "./static-router";
import "./styles.css";

// GitHub Pages 404 fallback restores a deep link before the router starts.
const params = new URLSearchParams(window.location.search);
const requested = params.get("chefox-path");
if (requested?.startsWith("/") && !requested.startsWith("//")) {
  const destination = new URL(
    `${import.meta.env.BASE_URL.replace(/\/$/, "")}${requested}`,
    window.location.origin,
  );
  if (destination.origin === window.location.origin)
    window.history.replaceState(
      null,
      "",
      destination.pathname + destination.search + destination.hash,
    );
}

const root = document.getElementById("root");
if (root)
  createRoot(root).render(<RouterProvider router={getStaticRouter()} />);
