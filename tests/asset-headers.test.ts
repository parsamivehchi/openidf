import assert from "node:assert/strict";
import { test } from "node:test";
import { headersFile, IMMUTABLE } from "../scripts/write-asset-headers.mjs";

test("the rule covers the hashed chunks under the base path, and nothing else", () => {
  assert.equal(IMMUTABLE, "public,max-age=31536000,immutable");
  assert.equal(headersFile("/openidf"), "/openidf/_next/static/*\n  Cache-Control: public,max-age=31536000,immutable\n");
  assert.equal(headersFile("/openidf/"), headersFile("/openidf"));
  assert.equal(headersFile("/"), "/_next/static/*\n  Cache-Control: public,max-age=31536000,immutable\n");
});
