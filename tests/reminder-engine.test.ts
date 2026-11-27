import test from "node:test";
import assert from "node:assert/strict";
import {
  determineDueTrigger,
  getNextEthicalSendTimeWib,
  getRandomDelayMs,
  getWibDateParts,
  isKillSwitchActive,
  isWithinEthicalWindowWib,
  renderReminderTemplate,
} from "../src/lib/reminders/engine";

test("isWithinEthicalWindowWib mengizinkan 08:00-19:59 WIB dan menolak di luar jam itu", () => {
  // 08:00 WIB = 01:00 UTC
  assert.equal(isWithinEthicalWindowWib(new Date("2026-11-26T01:00:00Z")), true);
  // 19:59 WIB = 12:59 UTC
  assert.equal(isWithinEthicalWindowWib(new Date("2026-11-26T12:59:00Z")), true);
  // 20:00 WIB = 13:00 UTC (ditolak)
  assert.equal(isWithinEthicalWindowWib(new Date("2026-11-26T13:00:00Z")), false);
  // 07:59 WIB = 00:59 UTC (ditolak)
  assert.equal(isWithinEthicalWindowWib(new Date("2026-11-26T00:59:00Z")), false);
});

test("getNextEthicalSendTimeWib menunda pengiriman malam ke pukul 08:00 WIB hari berikutnya", () => {
  // 21:30 WIB pada 26 Nov = 14:30 UTC 26 Nov -> harus ditunda ke 08:00 WIB 27 Nov (01:00 UTC 27 Nov)
  const night = new Date("2026-11-26T14:30:00Z");
  const next = getNextEthicalSendTimeWib(night);
  const parts = getWibDateParts(next);
  assert.equal(parts.isoDate, "2026-11-27");
  assert.equal(parts.hour, 8);
  assert.equal(parts.minute, 0);

  // 06:00 WIB pada 26 Nov = 23:00 UTC 25 Nov -> harus ditunda ke 08:00 WIB 26 Nov
  const earlyMorning = new Date("2026-11-25T23:00:00Z");
  const nextSameDay = getNextEthicalSendTimeWib(earlyMorning);
  const partsSameDay = getWibDateParts(nextSameDay);
  assert.equal(partsSameDay.isoDate, "2026-11-26");
  assert.equal(partsSameDay.hour, 8);
});

test("determineDueTrigger memetakan H-3, H-0, dan H+3 dengan tepat", () => {
  assert.equal(determineDueTrigger("2026-11-29", "2026-11-26"), "H_MINUS_3");
  assert.equal(determineDueTrigger("2026-11-26", "2026-11-26"), "H_ZERO");
  assert.equal(determineDueTrigger("2026-11-23", "2026-11-26"), "H_PLUS_3");
  assert.equal(determineDueTrigger("2026-11-27", "2026-11-26"), null);
});

test("isKillSwitchActive menghentikan pengingat untuk PENDING_VERIFICATION, PAID, CANCELLED, DRAFT", () => {
  assert.equal(isKillSwitchActive("PENDING_VERIFICATION"), true);
  assert.equal(isKillSwitchActive("PAID"), true);
  assert.equal(isKillSwitchActive("CANCELLED"), true);
  assert.equal(isKillSwitchActive("DRAFT"), true);
  assert.equal(isKillSwitchActive("UNPAID"), false);
  assert.equal(isKillSwitchActive("OVERDUE"), false);
});

test("renderReminderTemplate mengisi seluruh variabel dinamis dengan format Indonesia", () => {
  const output = renderReminderTemplate(
    "Halo {nama}, tagihan {nomor_invoice} dari {nama_bisnis} sebesar {nominal} jatuh tempo {jatuh_tempo}. Link: {link_invoice}",
    {
      nama: "Budi",
      nomor_invoice: "INV-001",
      nama_bisnis: "Kos Melati",
      nominal: 1500000,
      jatuh_tempo: "2026-12-01",
      link_invoice: "https://tagihwa.id/inv/abc",
    }
  );
  assert.match(output, /Halo Budi/);
  assert.match(output, /INV-001/);
  assert.match(output, /Kos Melati/);
  assert.match(output, /Rp\s?1\.500\.000/);
  assert.match(output, /https:\/\/tagihwa\.id\/inv\/abc/);
});

test("getRandomDelayMs selalu berada di rentang 5000-15000 ms", () => {
  for (let i = 0; i < 20; i++) {
    const d = getRandomDelayMs(5000, 15000);
    assert.ok(d >= 5000 && d <= 15000);
  }
});
