import test from "node:test";
import assert from "node:assert/strict";
import { decryptSecret, encryptSecret } from "../src/lib/crypto";
import {
  normalizeWhatsappNumber,
  parseCustomersCsv,
} from "../src/lib/utils";
import { canCreateInvoiceForPlan } from "../src/lib/plans";

test("encryptSecret & decryptSecret melakukan round-trip AES-256-GCM dengan aman", () => {
  const original = "fonnte_secret_token_abc_12345";
  const encrypted = encryptSecret(original);
  assert.notEqual(encrypted, original);
  assert.equal(encrypted.split(":").length, 3);
  assert.equal(decryptSecret(encrypted), original);
});

test("normalizeWhatsappNumber menormalisasi berbagai format nomor Indonesia ke 628xxx", () => {
  assert.equal(normalizeWhatsappNumber("0812-3456-7890"), "6281234567890");
  assert.equal(normalizeWhatsappNumber("+62 812 3456 7890"), "6281234567890");
  assert.equal(normalizeWhatsappNumber("81234567890"), "6281234567890");
  assert.equal(normalizeWhatsappNumber("12345"), null);
});

test("parseCustomersCsv mem-parsing baris valid dan melaporkan baris bermasalah", () => {
  const csv = [
    "nama,nomor_wa,email,catatan",
    "Budi,081234567890,budi@mail.com,Kamar 1",
    "Ani,123,ani@mail.com,Invalid WA",
  ].join("\n");

  const rows = parseCustomersCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].whatsapp_number, "6281234567890");
  assert.equal(rows[0].error, undefined);
  assert.ok(rows[1].error);
});

test("canCreateInvoiceForPlan menegakkan kuota Free (10), Business (300), dan Pro (unlimited)", () => {
  assert.equal(canCreateInvoiceForPlan("free", 9).allowed, true);
  assert.equal(canCreateInvoiceForPlan("free", 10).allowed, false);
  assert.equal(canCreateInvoiceForPlan("business", 299).allowed, true);
  assert.equal(canCreateInvoiceForPlan("business", 300).allowed, false);
  assert.equal(canCreateInvoiceForPlan("pro", 10000).allowed, true);
});
