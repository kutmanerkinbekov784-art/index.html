(function (root, factory) {
  const gradeHistory = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = gradeHistory;
  } else {
    root.gradeHistory = gradeHistory;
  }
})(globalThis, function () {
  function calculateQuarterlyResult(marks) {
    if (!Array.isArray(marks) || marks.length === 0 ||
      marks.some((mark) => !Number.isInteger(mark) || mark < 2 || mark > 5)) {
      throw new TypeError("Оценки должны быть целыми числами от 2 до 5.");
    }

    const sum = marks.reduce((total, mark) => total + mark, 0);
    const average = sum / marks.length;
    const currentGrade = Math.round(average);
    const targetGrade = Math.min(5, currentGrade + 1);
    let needed = 0;
    if (targetGrade > currentGrade) {
      const threshold = targetGrade - 0.5;
      needed = Math.max(0, Math.ceil(
        (threshold * marks.length - sum) / (targetGrade - threshold) - 1e-10
      ));
    }

    return { average, grade: currentGrade, target_grade: targetGrade, needed };
  }

  function appendQuarterlyMark(marks, mark) {
    if (!Number.isInteger(mark) || mark < 2 || mark > 5) {
      throw new TypeError("Оценка должна быть целым числом от 2 до 5.");
    }
    if (!Array.isArray(marks) || marks.some((value) =>
      !Number.isInteger(value) || value < 2 || value > 5
    )) {
      throw new TypeError("Сохранённые оценки должны быть целыми числами от 2 до 5.");
    }
    return [...marks, mark];
  }

  function mergeQuarterlyRecords(records) {
    const groups = new Map();
    records.filter((record) => record.calculator_type === "quarterly").forEach((record) => {
      const key = record.subject.trim().replace(/\s+/g, " ").toLocaleLowerCase("ru");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record);
    });

    return [...groups.values()].map((group) => {
      group.sort((left, right) => new Date(left.created_at) - new Date(right.created_at));
      const latest = group[group.length - 1];
      const marks = group.flatMap((record) => record.marks);
      return {
        record: {
          ...latest,
          marks,
          result: calculateQuarterlyResult(marks)
        },
        duplicateIds: group.slice(0, -1).map((record) => record.id)
      };
    });
  }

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

  return Object.freeze({
    appendQuarterlyMark,
    calculateQuarterlyResult,
    createQuarterlyRecords,
    createCollegeRecord,
    mergeQuarterlyRecords
  });
});
