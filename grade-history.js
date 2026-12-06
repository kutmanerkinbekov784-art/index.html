(function (root, factory) {
  const gradeHistory = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = gradeHistory;
  } else {
    root.gradeHistory = gradeHistory;
  }
})(globalThis, function () {
  function createQuarterlyRecords(rows, results) {
    if (!Array.isArray(rows) || !Array.isArray(results) || rows.length !== results.length) {
      throw new TypeError("Для каждой строки оценок нужен соответствующий результат.");
    }

    return rows.map((row, index) => {
      const result = results[index];
      return {
        calculator_type: "quarterly",
        subject: row.subject,
        marks: [...row.grades],
        result: {
          average: result.average,
          grade: result.currentGrade,
          target_grade: result.targetGrade,
          needed: result.needed
        }
      };
    });
  }

  function createCollegeRecord(calculation) {
    return {
      calculator_type: "college",
      subject: "Итог за семестр",
      marks: {
        semester: [...calculation.semesterMarks],
        exam: [...calculation.examMarks]
      },
      result: {
        score: calculation.score,
        grade: calculation.grade,
        earned_points: calculation.earnedPoints,
        max_points: calculation.maxPoints,
        thresholds: calculation.thresholds.map(({ grade, value }) => ({ grade, value }))
      }
    };
  }

  return Object.freeze({ createQuarterlyRecords, createCollegeRecord });
});
