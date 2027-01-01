import test from "node:test";
import assert from "node:assert/strict";
import {
  indexPathFor,
  partitionByEmittedRobots,
  robotsBlocksIndex,
  robotsFromHtml,
} from "./sitemap-emitted-robots.mjs";

test("a page that says noindex is never advertised", () => {
  const files = {
    "learn/category/painting/index.html":
      '<html><head><meta name="robots" content="noindex, follow"><title>Painting</title></head></html>',
    "learn/category/tiling/index.html":
      '<html><head><meta name="robots" content="index, follow, max-image-preview:large"><title>Tiling</title></head></html>',
    "index.html":
      '<html><head><meta name="robots" content="index, follow"></head></html>',
  };
  const { keep, dropped } = partitionByEmittedRobots(
    [
      { path: "/" },
      { path: "/learn/category/painting" },
      { path: "/learn/category/tiling" },
    ],
    (rel) => files[rel] ?? null,
  );
  assert.deepEqual(
    keep.map((r) => r.path),
    ["/", "/learn/category/tiling"],
  );
  assert.deepEqual(dropped, [
    { path: "/learn/category/painting", robots: "noindex, follow" },
  ]);
});

test("a page with no robots meta is kept", () => {
  const { keep, dropped } = partitionByEmittedRobots(
    [{ path: "/about" }],
    () => "<html><head><title>About</title></head></html>",
  );
  assert.equal(keep.length, 1);
  assert.equal(dropped.length, 0);
});

test("a page that was never emitted is kept, not silently dropped", () => {
  // A build with no database keeps URLs it cannot judge; dropping them would
  // delete the whole Learn tree from the sitemap on a bad night.
  const { keep } = partitionByEmittedRobots(
    [{ path: "/learn/some-article" }],
    () => null,
  );
  assert.deepEqual(
    keep.map((r) => r.path),
    ["/learn/some-article"],
  );
});

test("a reader that throws is treated as absent, not fatal", () => {
  const { keep } = partitionByEmittedRobots([{ path: "/x" }], () => {
    throw new Error("EACCES");
  });
  assert.equal(keep.length, 1);
});

test("googlebot's own meta is honoured too", () => {
  const html =
    '<meta name="googlebot" content="noindex, nofollow"><meta name="robots" content="index">';
  assert.equal(robotsFromHtml(html), "index");
  assert.equal(
    robotsBlocksIndex(
      robotsFromHtml('<meta name="googlebot" content="noindex">'),
    ),
    true,
  );
});

test("directives are matched as whole words", () => {
  assert.equal(robotsBlocksIndex("noindex, follow"), true);
  assert.equal(robotsBlocksIndex("NOINDEX"), true);
  assert.equal(
    robotsBlocksIndex("index, follow, max-image-preview:large"),
    false,
  );
  assert.equal(robotsBlocksIndex(""), false);
  assert.equal(robotsBlocksIndex(undefined), false);
});

test("paths map to the file the host serves", () => {
  assert.equal(indexPathFor("/"), "index.html");
  assert.equal(
    indexPathFor("/paint-calculator"),
    "paint-calculator/index.html",
  );
  assert.equal(
    indexPathFor("/paint-calculator/"),
    "paint-calculator/index.html",
  );
  assert.equal(indexPathFor("/a/b/"), "a/b/index.html");
  assert.equal(indexPathFor(""), "index.html");
});

test("robotsFromHtml tolerates attribute order and spacing", () => {
  assert.equal(
    robotsFromHtml("<meta content='noindex' name='robots'>"),
    "",
    "single quotes are not the form the prerenderer writes",
  );
  assert.equal(
    robotsFromHtml('<meta  name="robots"  content="noindex" />'),
    "noindex",
  );
  assert.equal(robotsFromHtml(null), "");
});
