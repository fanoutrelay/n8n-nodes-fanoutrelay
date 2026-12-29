import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { verifyRelaySignature } from "../dist/nodes/FanoutRelay/shared/signature.js";

describe("verifyRelaySignature", () => {
  it("accepts a valid delivery signature", () => {
    const secret = "whsec_test_secret";
    const body = '{"type":"invoice.paid"}';
    const t = 1767000000;
    const v1 = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
    assert.equal(verifyRelaySignature(secret, `t=${t},v1=${v1}`, body, t + 5), true);
  });

  it("rejects a bad signature", () => {
    assert.equal(verifyRelaySignature("whsec_test_secret", "t=1,v1=00", "{}", 1), false);
  });
});
