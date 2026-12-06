const test = require("node:test");
const assert = require("node:assert/strict");
const { createCollegeRecord, createQuarterlyRecords } = require("../grade-history.js");

test("quarterly history keeps each subject's marks and calculated grade", () => {
  const records = createQuarterlyRecords(
    [
      { subject: "Математика", grades: [5, 4, 3] },
      { subject: "История", grades: [4, 5] }
    ],
    [
      { average: 4, currentGrade: 4, targetGrade: 5, needed: 1 },
      { average: 4.5, currentGrade: 5, targetGrade: 5, needed: 0 }
    ]
  );

  assert.deepEqual(records, [
    {
      calculator_type: "quarterly",
      subject: "Математика",
      marks: [5, 4, 3],
      result: { average: 4, grade: 4, target_grade: 5, needed: 1 }
    },
    {
      calculator_type: "quarterly",
      subject: "История",
      marks: [4, 5],
      result: { average: 4.5, grade: 5, target_grade: 5, needed: 0 }
    }
  ]);
});

test("college history keeps semester and exam marks, thresholds, and final result", () => {
  const record = createCollegeRecord({
    semesterMarks: [8, 7, 10],
    examMarks: [18, 20],
    score: 86.25,
    grade: 4,
    earnedPoints: 55,
    maxPoints: 64,
    thresholds: [
      { grade: 3, value: 50 },
      { grade: 4, value: 75 },
      { grade: 5, value: 90 }
    ]
  });

  assert.deepEqual(record, {
    calculator_type: "college",
    subject: "Итог за семестр",
    marks: { semester: [8, 7, 10], exam: [18, 20] },
    result: {
      score: 86.25,
      grade: 4,
      earned_points: 55,
      max_points: 64,
      thresholds: [
        { grade: 3, value: 50 },
        { grade: 4, value: 75 },
        { grade: 5, value: 90 }
      ]
    }
  });
});

test("college history supports results without grade thresholds", () => {
  const record = createCollegeRecord({
    semesterMarks: [12, 14],
    examMarks: [],
    score: 26,
    grade: null,
    earnedPoints: 26,
    maxPoints: 100,
    thresholds: []
  });

  assert.equal(record.result.grade, null);
  assert.deepEqual(record.marks, { semester: [12, 14], exam: [] });
});

test("quarterly history rejects mismatched rows and results", () => {
  assert.throws(() => createQuarterlyRecords([{ subject: "Математика", grades: [5] }], []), {
    name: "TypeError"
  });
});
