import assert from "node:assert/strict";
import { normalizePhone } from "../src/phone.js";

assert.equal(normalizePhone("01712 345 678"), "01712345678");
assert.equal(normalizePhone("+880-1712-345-678"), "01712345678");
assert.equal(normalizePhone("00880 1712 345 678"), "01712345678");
assert.equal(normalizePhone("01712.345.678"), "01712345678");
assert.equal(normalizePhone(""), "");
assert.equal(normalizePhone(null), "");
console.log("Bangladesh phone normalization tests passed");
