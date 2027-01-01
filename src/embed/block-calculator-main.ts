import { mountBlockCalculator } from "./block-calculator";
import { parseEmbedParams } from "./embed-config";

const root = document.getElementById("frelux-embed");
if (root) {
  const { market, display, prefill } = parseEmbedParams(window.location.search);
  document.documentElement.dataset.fxTheme = display.theme;
  mountBlockCalculator(root, { market, ...display, prefill });
}
