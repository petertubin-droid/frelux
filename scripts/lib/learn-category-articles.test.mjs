import test from "node:test";
import assert from "node:assert/strict";
import {
  articlesInCategory,
  categoryHasGuides,
  childSlugsByParent,
} from "./learn-category-articles.mjs";

const categories = [
  { slug: "painting", parent_slug: null },
  { slug: "painting-guides", parent_slug: "painting" },
  { slug: "surface-preparation", parent_slug: "painting" },
  { slug: "tiling", parent_slug: null },
  { slug: "tiling-guides", parent_slug: "tiling" },
  { slug: "empty-parent", parent_slug: null },
  { slug: "empty-child", parent_slug: "empty-parent" },
];

const articles = [
  { slug: "a", category_slug: "painting-guides" },
  { slug: "b", category_slug: "painting-guides" },
  { slug: "c", category_slug: "surface-preparation" },
  { slug: "d", category_slug: "tiling-guides" },
  { slug: "e", category_slug: null },
];

test("a parent category lists its children's guides", () => {
  const children = childSlugsByParent(categories);
  const listed = articlesInCategory(articles, children, "painting");
  assert.deepEqual(
    listed.map((a) => a.slug),
    ["a", "b", "c"],
    "the parent must show every guide filed under its children",
  );
});

test("a parent's own articles are listed alongside its children's", () => {
  const children = childSlugsByParent(categories);
  const withParentArticle = [
    ...articles,
    { slug: "filed-on-parent", category_slug: "painting" },
  ];
  const listed = articlesInCategory(withParentArticle, children, "painting");
  assert.equal(listed.length, 4);
  assert.ok(listed.some((a) => a.slug === "filed-on-parent"));
});

test("a leaf category lists only its own guides", () => {
  const children = childSlugsByParent(categories);
  const listed = articlesInCategory(articles, children, "painting-guides");
  assert.deepEqual(
    listed.map((a) => a.slug),
    ["a", "b"],
  );
});

test("one category's guides never leak into another's", () => {
  const children = childSlugsByParent(categories);
  const tiling = articlesInCategory(articles, children, "tiling");
  assert.deepEqual(
    tiling.map((a) => a.slug),
    ["d"],
  );
  assert.ok(!tiling.some((a) => a.category_slug?.startsWith("painting")));
});

test("an article with no category belongs to no category page", () => {
  const children = childSlugsByParent(categories);
  for (const slug of ["painting", "tiling", "empty-parent"]) {
    assert.ok(
      !articlesInCategory(articles, children, slug).some((a) => a.slug === "e"),
    );
  }
});

test("a parent whose children are all empty has nothing to show", () => {
  const children = childSlugsByParent(categories);
  assert.equal(categoryHasGuides(articles, children, "empty-parent"), false);
  assert.equal(
    articlesInCategory(articles, children, "empty-parent").length,
    0,
  );
  assert.equal(categoryHasGuides(articles, children, "painting"), true);
});

test("a missing category row and an empty article list are not a crash", () => {
  const children = childSlugsByParent(categories);
  assert.deepEqual(
    articlesInCategory(articles, children, "no-such-category"),
    [],
  );
  assert.deepEqual(articlesInCategory([], children, "painting"), []);
  assert.deepEqual(articlesInCategory(articles, new Map(), "painting"), []);
  assert.deepEqual(articlesInCategory(null, children, "painting"), []);
  assert.deepEqual(childSlugsByParent(null).size, 0);
});
