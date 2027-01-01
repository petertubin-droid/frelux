import { mountBlockCalculator } from "./block-calculator";

const root = document.getElementById("frelux-embed");
if (root) {
  const params = new URLSearchParams(window.location.search);
  mountBlockCalculator(root, { market: params.get("market") });
}
