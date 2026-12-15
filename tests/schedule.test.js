const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeScheduleEntries, parseScheduleOcr } = require("../schedule.js");

test("normalizes weekday lesson rows and sorts them by day and lesson", () => {
  assert.deepEqual(normalizeScheduleEntries([
    { day: 2, lessonNumber: 2, startTime: "10:00", subject: " Физика " },
    { day: 0, lessonNumber: 1, startTime: "", subject: "Математика" }
  ]), [
    { day: 0, lessonNumber: 1, startTime: "", subject: "Математика" },
    { day: 2, lessonNumber: 2, startTime: "10:00", subject: "Физика" }
  ]);
});

test("rejects weekends, duplicate lesson slots, invalid times, and empty subjects", () => {
  assert.throws(() => normalizeScheduleEntries([
    { day: 5, lessonNumber: 1, subject: "Математика" }
  ]), /будние дни/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, subject: "Математика" },
    { day: 0, lessonNumber: 1, subject: "Физика" }
  ]), /одинакового номера/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, startTime: "25:00", subject: "Математика" }
  ]), /формате/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, subject: " " }
  ]), /название предмета/);
});

test("imports weekday entries from OCR text and ignores weekend entries", () => {
  assert.deepEqual(parseScheduleOcr(
    "Понедельник\n1. Математика 8:00-8:45\n2 Русский язык\nСуббота\n1. Физика 9:00\nПятница: История 10:15"
  ), [
    { day: 0, lessonNumber: 1, startTime: "08:00", subject: "Математика" },
    { day: 0, lessonNumber: 2, startTime: "", subject: "Русский язык" },
    { day: 4, lessonNumber: 1, startTime: "10:15", subject: "История" }
  ]);
});

test("OCR text without recognized weekdays does not create guessed entries", () => {
  assert.deepEqual(parseScheduleOcr("Математика 8:00\nРусский язык"), []);
});
