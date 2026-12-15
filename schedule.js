(function (root, factory) {
  const schedule = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = schedule;
  } else {
    root.schoolSchedule = schedule;
  }
})(globalThis, function () {
  const DAYS = Object.freeze(["Понедельник", "Вторник", "Среда", "Четверг", "Пятница"]);
  const DAY_ALIASES = [
    ["понедельник", "понед", "пн"],
    ["вторник", "втор", "вт"],
    ["среда", "среду", "сред", "ср"],
    ["четверг", "четвер", "чт"],
    ["пятница", "пятницу", "пят", "пт"]
  ];

  function normalizeScheduleEntries(entries) {
    if (!Array.isArray(entries) || entries.length > 60) {
      throw new TypeError("В расписании должно быть не больше 60 уроков.");
    }

    const occupiedLessons = new Set();
    const normalized = entries.map((entry) => {
      const day = Number(entry?.day);
      const lessonNumber = Number(entry?.lessonNumber);
      const subject = typeof entry?.subject === "string"
        ? entry.subject.trim().replace(/\s+/g, " ")
        : "";
      const startTime = typeof entry?.startTime === "string" ? entry.startTime.trim() : "";

      if (!Number.isInteger(day) || day < 0 || day >= DAYS.length) {
        throw new TypeError("Расписание можно составить только на будние дни.");
      }
      if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 20) {
        throw new TypeError("Номер урока должен быть от 1 до 20.");
      }
      if (!subject || subject.length > 80) {
        throw new TypeError("Укажи название предмета длиной до 80 символов.");
      }
      if (startTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime)) {
        throw new TypeError("Время начала должно быть в формате ЧЧ:ММ.");
      }

      const key = `${day}:${lessonNumber}`;
      if (occupiedLessons.has(key)) {
        throw new TypeError("В один день не может быть двух уроков с одинаковым номером.");
      }
      occupiedLessons.add(key);
      return { day, lessonNumber, startTime, subject };
    });

    return normalized.sort((left, right) =>
      left.day - right.day || left.lessonNumber - right.lessonNumber
    );
  }

  function parseScheduleOcr(text) {
    if (typeof text !== "string") return [];
    const entries = [];
    const nextLessonByDay = new Map();
    let currentDay = null;

    text.replace(/\r\n?/g, "\n").split("\n").forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) return;
      if (/^(?:суббота|сб|воскресенье|вс)(?:\s|:|$)/iu.test(line)) {
        currentDay = null;
        return;
      }

      const dayMatch = line.match(/(?:^|[\s,;|])([А-Яа-яЁё]+)/u);
      let content = line;
      if (dayMatch) {
        const token = dayMatch[1].toLocaleLowerCase("ru");
        const day = DAY_ALIASES.findIndex((aliases) => aliases.some((alias) =>
          token === alias || (alias.length > 3 && token.startsWith(alias))
        ));
        if (day >= 0) {
          currentDay = day;
          content = line.slice(dayMatch.index + dayMatch[0].length).replace(/^[\s:;,|–—-]+/, "");
        }
      }
      if (currentDay === null || !content) return;

      const timeMatch = content.match(/\b((?:[01]?\d|2[0-3]))[.:]([0-5]\d)(?:\s*[-–—]\s*(?:[01]?\d|2[0-3])[.:][0-5]\d)?\b/);
      const startTime = timeMatch
        ? `${String(Number(timeMatch[1])).padStart(2, "0")}:${timeMatch[2]}`
        : "";
      let subjectText = timeMatch
        ? `${content.slice(0, timeMatch.index)} ${content.slice(timeMatch.index + timeMatch[0].length)}`
        : content;
      const numberMatch = subjectText.match(/^\s*(\d{1,2})\s*[.)]?\s*/);
      const lessonNumber = numberMatch
        ? Number(numberMatch[1])
        : (nextLessonByDay.get(currentDay) || 0) + 1;
      if (numberMatch) subjectText = subjectText.slice(numberMatch[0].length);
      const subject = subjectText
        .replace(/^[\s:;,|–—-]+|[\s:;,|–—-]+$/g, "")
        .replace(/\s+/g, " ")
        .slice(0, 80);

      if (!subject || /^\d+$/.test(subject)) return;
      nextLessonByDay.set(currentDay, Math.max(nextLessonByDay.get(currentDay) || 0, lessonNumber));
      entries.push({ day: currentDay, lessonNumber, startTime, subject });
    });

    const uniqueEntries = [];
    const seen = new Set();
    entries.forEach((entry) => {
      const key = `${entry.day}:${entry.lessonNumber}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueEntries.push(entry);
      }
    });
    return normalizeScheduleEntries(uniqueEntries);
  }

  return Object.freeze({ DAYS, normalizeScheduleEntries, parseScheduleOcr });
});
