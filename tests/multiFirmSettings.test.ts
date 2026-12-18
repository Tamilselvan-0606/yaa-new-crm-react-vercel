import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  extractStoredMultiFirmFlag,
  isMultiFirmActive,
} from "../src/utils/multiFirm.ts";

describe("multiFirm settings resolution", () => {
  it("returns false when backend multiFirmEnabled is false even if defaultFirmId is set", () => {
    assert.equal(
      isMultiFirmActive(
        {
          multiFirmEnabled: false,
          defaultFirmId: "0d874b1e-6afc-4033-a6ed-ca1c86c37631",
        } as { multiFirmEnabled?: boolean | null },
        { multiFirm: { multiFirmEnabled: true } },
      ),
      false,
    );
  });

  it("returns true when backend multiFirmEnabled is true even if stale storage says false", () => {
    assert.equal(
      isMultiFirmActive(
        { multiFirmEnabled: true },
        { multiFirm: { multiFirmEnabled: false } },
      ),
      true,
    );
  });

  it("falls back to nested or flat stored snapshot when backend flag is absent", () => {
    assert.equal(
      extractStoredMultiFirmFlag({ multiFirm: { multiFirmEnabled: true } }),
      true,
    );
    assert.equal(
      extractStoredMultiFirmFlag({ genMultiFirmEnabled: false }),
      false,
    );
    assert.equal(
      isMultiFirmActive(undefined, { multiFirm: { multiFirmEnabled: true } }),
      true,
    );
  });

  it("defaults to false when both backend and storage values are absent", () => {
    assert.equal(isMultiFirmActive(undefined, undefined), false);
    assert.equal(isMultiFirmActive({}, {}), false);
  });
});
