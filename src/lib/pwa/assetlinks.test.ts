import { describe, expect, it } from "vitest";
import {
  buildAssetLinks,
  normaliseFingerprint,
} from "../../../scripts/lib/assetlinks.mjs";

/**
 * The build script is plain .mjs with no declarations, so the two functions are
 * given a shape here. Without it every call is `{}` and the file fails the
 * project type check, which is the gate the pre-push hook runs.
 */
type AssetLinksInput = { packageName?: string; fingerprints?: string };
type AssetLinksResult = {
  json?: { target: { sha256_cert_fingerprints: string[] } }[];
  error?: string;
} | null;

const build = buildAssetLinks as unknown as (
  input?: AssetLinksInput,
) => AssetLinksResult;
const normalise = normaliseFingerprint as unknown as (value: string) => string;

const FP =
  "14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5";

describe("Digital Asset Links", () => {
  it("publishes nothing until the owner sets the package and key", () => {
    expect(build({ packageName: "", fingerprints: "" })).toBeNull();
    expect(build({})).toBeNull();
  });

  it("writes the statement Chrome checks for a Trusted Web Activity", () => {
    const r = build({
      packageName: "com.freluxtools.app",
      fingerprints: FP,
    });
    expect(r?.json).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "com.freluxtools.app",
          sha256_cert_fingerprints: [FP],
        },
      },
    ]);
  });

  it("accepts lower case or colon-free fingerprints and several keys", () => {
    const plain = FP.replace(/:/g, "").toLowerCase();
    const other = "AA".repeat(32);
    const r = build({
      packageName: "com.freluxtools.app",
      fingerprints: `${plain}, ${other}`,
    });
    expect(r?.json?.[0].target.sha256_cert_fingerprints).toEqual([
      FP,
      normalise(other),
    ]);
  });

  it("refuses a wrong fingerprint or package instead of publishing a broken link", () => {
    expect(
      build({ packageName: "com.freluxtools.app", fingerprints: "AB:CD" })?.error,
    ).toMatch(/SHA-256/);
    expect(build({ packageName: "frelux", fingerprints: FP })?.error).toMatch(
      /package/,
    );
    expect(
      build({ packageName: "com.freluxtools.app", fingerprints: "" })?.error,
    ).toMatch(/empty/);
  });
});
