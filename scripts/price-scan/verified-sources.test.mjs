import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  isVerifiedCatalogueUrl,
  loadVerifiedCatalogueUrls,
  sourceKey,
} from "./verified-sources.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const registry = loadVerifiedCatalogueUrls(HERE);

test("the registry carries the probed catalogues", () => {
  assert.ok(registry.size >= 8, `expected at least 8 verified sources, got ${registry.size}`);
});

test("a registered catalogue is verified and an unknown host is not", () => {
  assert.equal(isVerifiedCatalogueUrl("https://plyco.com.au/products.json?limit=250", registry), true);
  assert.equal(isVerifiedCatalogueUrl("https://example.com/products.json", registry), false);
  assert.equal(isVerifiedCatalogueUrl("", registry), false);
});

test("the key ignores case, trailing slashes and query order", () => {
  assert.equal(
    sourceKey("https://PLYCO.com.au/products.json/?limit=250"),
    sourceKey("https://plyco.com.au/products.json"),
  );
  // A different path on the same host is a different feed, not a pass.
  assert.equal(
    isVerifiedCatalogueUrl("https://plyco.com.au/some-other-feed.json", registry),
    false,
  );
});
