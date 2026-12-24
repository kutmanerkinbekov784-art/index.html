(function (root, factory) {
  const schedule = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = schedule;
  } else {
    root.schoolSchedule = schedule;
  }
})(globalThis, function () {
  const DAYS = Object.freeze(["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"]);
  const CLASS_HOUR_SUBJECT = "Классный час";
  const CLASS_HOUR_DURATION_MINUTES = Object.freeze({ winter: 30, summer: 35 });
  const DAY_ALIASES = [
    ["понедельник", "понед", "пн"],
    ["вторник", "втор", "вт"],
    ["среда", "среду", "сред", "ср"],
    ["четверг", "четвер", "чт"],
    ["пятница", "пятницу", "пят", "пт"],
    ["суббота", "субботу", "суббот", "сб"]
  ];
  const LESSON_DURATION_MINUTES = Object.freeze({ winter: 40, summer: 45 });
  const BREAK_DURATION_MINUTES = 5;
  const SHIFT_START_MINUTES = Object.freeze({
    winter: Object.freeze({ 1: 8 * 60, 2: 13 * 60 }),
    summer: Object.freeze({ 1: 8 * 60, 2: 13 * 60 + 15 })
  });

  function normalizeScheduleSettings(settings = {}) {
    const season = settings?.season ?? "winter";
    const shift = Number(settings?.shift ?? 1);
    if (season !== "winter" && season !== "summer") {
      throw new TypeError("Выбери зимнее или летнее расписание.");
    }
    if (shift !== 1 && shift !== 2) {
      throw new TypeError("Номер смены должен быть 1 или 2.");
    }
    return { season, shift };
  }

  function getLessonTime(lessonNumber, settings = {}, lessonTypes = {}) {
    const normalizedSettings = normalizeScheduleSettings(settings);
    if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 20) {
      throw new TypeError("Номер урока должен быть от 1 до 20.");
    }
    if (!lessonTypes || typeof lessonTypes !== "object" || Array.isArray(lessonTypes)) {
      throw new TypeError("Укажи типы уроков для расчёта расписания.");
    }
    Object.entries(lessonTypes).forEach(([number, type]) => {
      if (!/^(?:[1-9]|1\d|20)$/.test(number) || (type !== "lesson" && type !== "class_hour")) {
        throw new TypeError("Указан неверный тип урока.");
      }
    });

    const durationFor = (number) => lessonTypes[number] === "class_hour"
      ? CLASS_HOUR_DURATION_MINUTES[normalizedSettings.season]
      : LESSON_DURATION_MINUTES[normalizedSettings.season];
    let startMinutes = SHIFT_START_MINUTES[normalizedSettings.season][normalizedSettings.shift];
    for (let number = 1; number < lessonNumber; number++) {
      startMinutes += durationFor(number) + BREAK_DURATION_MINUTES;
    }
    const duration = durationFor(lessonNumber);
    const endMinutes = startMinutes + duration;
    if (endMinutes >= 24 * 60) return { startTime: "", endTime: "" };
    const formatTime = (minutes) =>
      `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    return { startTime: formatTime(startMinutes), endTime: formatTime(endMinutes) };
  }

  function normalizeScheduleEntries(entries, allowedSubjects, { allowMultipleClassHours = false } = {}) {
    if (!Array.isArray(entries) || entries.length > 60) {
      throw new TypeError("В расписании должно быть не больше 60 уроков.");
    }

    const occupiedLessons = new Set();
    let classHourCount = 0;
    const allowedSubjectNames = Array.isArray(allowedSubjects)
      ? new Set(allowedSubjects.map((subject) => String(subject).trim().toLocaleLowerCase("ru")))
      : null;
    const normalized = entries.map((entry) => {
      const day = Number(entry?.day);
      const lessonNumber = Number(entry?.lessonNumber);
      const rawSubject = typeof entry?.subject === "string"
        ? entry.subject.trim().replace(/\s+/g, " ")
        : "";
      const subject = rawSubject.toLocaleLowerCase("ru") === CLASS_HOUR_SUBJECT.toLocaleLowerCase("ru")
        ? CLASS_HOUR_SUBJECT
        : rawSubject;
      const startTime = typeof entry?.startTime === "string" ? entry.startTime.trim() : "";

      if (!Number.isInteger(day) || day < 0 || day >= DAYS.length) {
        throw new TypeError("Расписание можно составить с понедельника по субботу.");
      }
      if (!Number.isInteger(lessonNumber) || lessonNumber < 1 || lessonNumber > 20) {
        throw new TypeError("Номер урока должен быть от 1 до 20.");
      }
      if (!subject || subject.length > 80) {
        throw new TypeError("Укажи название предмета длиной до 80 символов.");
      }
      if (subject !== CLASS_HOUR_SUBJECT && allowedSubjectNames &&
        !allowedSubjectNames.has(subject.toLocaleLowerCase("ru"))) {
        throw new TypeError("Выбери предмет из своего списка.");
      }
      if (subject === CLASS_HOUR_SUBJECT) {
        classHourCount++;
        if (classHourCount > 1 && !allowMultipleClassHours) {
          throw new TypeError("В расписании можно указать только один классный час в неделю.");
        }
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
      if (/^(?:воскресенье|вс)(?:\s|:|$)/iu.test(line)) {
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

  return Object.freeze({
    DAYS,
    CLASS_HOUR_SUBJECT,
    CLASS_HOUR_DURATION_MINUTES,
    BREAK_DURATION_MINUTES,
    LESSON_DURATION_MINUTES,
    getLessonTime,
    normalizeScheduleEntries,
    normalizeScheduleSettings,
    parseScheduleOcr
  });
});
