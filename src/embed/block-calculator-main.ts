import { mountEmbedCalculators } from "./multi-calculator";
import { parseEmbedParams } from "./embed-config";

const root = document.getElementById("frelux-embed");
if (root) {
  const { market, display, prefill } = parseEmbedParams(window.location.search);
  document.documentElement.dataset.fxTheme = display.theme;
  mountEmbedCalculators(root, { market, ...display, prefill });
}
