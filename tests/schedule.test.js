const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getLessonTime,
  normalizeScheduleEntries,
  normalizeScheduleSettings,
  parseScheduleOcr
} = require("../schedule.js");

test("normalizes weekday lesson rows and sorts them by day and lesson", () => {
  assert.deepEqual(normalizeScheduleEntries([
    { day: 2, lessonNumber: 2, startTime: "10:00", subject: " Физика " },
    { day: 5, lessonNumber: 1, startTime: "", subject: "Музыка" },
    { day: 0, lessonNumber: 1, startTime: "", subject: "Математика" }
  ]), [
    { day: 0, lessonNumber: 1, startTime: "", subject: "Математика" },
    { day: 2, lessonNumber: 2, startTime: "10:00", subject: "Физика" },
    { day: 5, lessonNumber: 1, startTime: "", subject: "Музыка" }
  ]);
});

test("rejects Sundays, duplicate lesson slots, invalid times, and empty subjects", () => {
  assert.throws(() => normalizeScheduleEntries([
    { day: 6, lessonNumber: 1, subject: "Математика" }
  ]), /с понедельника по субботу/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, subject: "Математика" },
    { day: 0, lessonNumber: 1, subject: "Физика" }
  ]), /одинаковым номером/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, startTime: "25:00", subject: "Математика" }
  ]), /формате/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, subject: " " }
  ]), /название предмета/);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, subject: "Химия" }
  ], ["Математика"]), /из своего списка/);
  assert.deepEqual(normalizeScheduleEntries([
    { day: 5, lessonNumber: 1, subject: "классный час" }
  ], ["Математика"]), [
    { day: 5, lessonNumber: 1, startTime: "", subject: "Классный час" }
  ]);
  assert.throws(() => normalizeScheduleEntries([
    { day: 0, lessonNumber: 1, subject: "Классный час" },
    { day: 5, lessonNumber: 1, subject: "Классный час" }
  ]), /только один классный час в неделю/);
});

test("keeps legacy duplicate class-hour entries available for explicit editing", () => {
  const savedEntries = [
    { day: 0, lessonNumber: 1, subject: "Классный час" },
    { day: 5, lessonNumber: 1, subject: "Классный час" }
  ];

  assert.deepEqual(normalizeScheduleEntries(savedEntries, undefined, {
    allowMultipleClassHours: true
  }), savedEntries.map((entry) => ({ ...entry, startTime: "" })));
  assert.throws(() => normalizeScheduleEntries(savedEntries), /только один классный час в неделю/);
});

test("calculates winter lesson times for both shifts with five-minute breaks", () => {
  assert.deepEqual(getLessonTime(1, { season: "winter", shift: 1 }), {
    startTime: "08:00",
    endTime: "08:40"
  });
  assert.deepEqual(getLessonTime(2, { season: "winter", shift: 1 }), {
    startTime: "08:45",
    endTime: "09:25"
  });
  assert.deepEqual(getLessonTime(1, { season: "winter", shift: 2 }), {
    startTime: "13:00",
    endTime: "13:40"
  });
  assert.deepEqual(getLessonTime(2, { season: "winter", shift: 1 }, { 2: "class_hour" }), {
    startTime: "08:45",
    endTime: "09:15"
  });
  assert.deepEqual(getLessonTime(3, { season: "winter", shift: 1 }, { 2: "class_hour" }), {
    startTime: "09:20",
    endTime: "10:00"
  });
});

test("calculates summer lesson times for both shifts with five-minute breaks", () => {
  assert.deepEqual(getLessonTime(1, { season: "summer", shift: 1 }), {
    startTime: "08:00",
    endTime: "08:45"
  });
  assert.deepEqual(getLessonTime(2, { season: "summer", shift: 1 }), {
    startTime: "08:50",
    endTime: "09:35"
  });
  assert.deepEqual(getLessonTime(1, { season: "summer", shift: 2 }), {
    startTime: "13:15",
    endTime: "14:00"
  });
  assert.deepEqual(getLessonTime(2, { season: "summer", shift: 2 }), {
    startTime: "14:05",
    endTime: "14:50"
  });
  assert.deepEqual(getLessonTime(2, { season: "summer", shift: 1 }, { 2: "class_hour" }), {
    startTime: "08:50",
    endTime: "09:25"
  });
  assert.deepEqual(getLessonTime(3, { season: "summer", shift: 1 }, { 2: "class_hour" }), {
    startTime: "09:30",
    endTime: "10:15"
  });
  assert.deepEqual(getLessonTime(15, { season: "summer", shift: 2 }), {
    startTime: "",
    endTime: ""
  });
});

test("normalizes schedule settings and rejects unknown seasons or shifts", () => {
  assert.deepEqual(normalizeScheduleSettings(), { season: "winter", shift: 1 });
  assert.throws(() => normalizeScheduleSettings({ season: "spring", shift: 1 }), /зимнее или летнее/);
  assert.throws(() => normalizeScheduleSettings({ season: "summer", shift: 3 }), /смены должен быть/);
});

test("imports weekday and Saturday entries while ignoring Sunday", () => {
  assert.deepEqual(parseScheduleOcr(
    "Понедельник\n1. Математика 8:00-8:45\n2 Русский язык\nСуббота\n1. Физика 9:00\nВоскресенье\n1. Химия\nПятница: История 10:15"
  ), [
    { day: 0, lessonNumber: 1, startTime: "08:00", subject: "Математика" },
    { day: 0, lessonNumber: 2, startTime: "", subject: "Русский язык" },
    { day: 5, lessonNumber: 1, startTime: "09:00", subject: "Физика" },
    { day: 4, lessonNumber: 1, startTime: "10:15", subject: "История" }
  ]);
});

test("rejects OCR imports containing more than one class hour in a week", () => {
  assert.throws(() => parseScheduleOcr(
    "Понедельник\n1. Классный час\nСуббота\n1. Классный час"
  ), /только один классный час в неделю/);
});

test("OCR text without recognized weekdays does not create guessed entries", () => {
  assert.deepEqual(parseScheduleOcr("Математика 8:00\nРусский язык"), []);
});
