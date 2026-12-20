      if (checkbox.checked && !checklistDone.includes(id)) {
        checklistDone.push(id);
      } else {
        checklistDone = checklistDone.filter((itemId) => itemId !== id);
      }

      writeStorage(STORAGE.checklist, checklistDone);
      renderChecklist();
    });
  }

  renderChecklist();

  /* -------------------------------------------------------
     НАРОДНЫЙ КАЛЕНДАРЬ ЧУВАШИИ
  ------------------------------------------------------- */

  const folkCalendarList = $('folkCalendarList');
  const nextFolkHoliday = $('nextFolkHoliday');

  function getEasterDate(year) {
    // Православная Пасха: расчёт по юлианскому календарю.
    const a = year % 4;
    const b = year % 7;
    const c = year % 19;
    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;
    const month = Math.floor((d + e + 114) / 31);
    const day = ((d + e + 114) % 31) + 1;

    const julianDate = new Date(Date.UTC(year, month - 1, day));
    julianDate.setUTCDate(julianDate.getUTCDate() + 13);

    return new Date(
      julianDate.getUTCFullYear(),
      julianDate.getUTCMonth(),
      julianDate.getUTCDate()
    );
  }

  function getHolidayDates(holiday, year) {
    if (holiday.dateRule === 'fixedRange') {
      return {
        start: new Date(year, holiday.startMonth, holiday.startDay),
        end: new Date(year, holiday.endMonth, holiday.endDay)
      };
    }

    if (holiday.dateRule === 'easterRange') {
      const easter = getEasterDate(year);

      return {
        start: addDays(easter, holiday.startOffset),
        end: addDays(easter, holiday.endOffset)
      };
    }

    return null;
  }

  function getNextHolidayInfo(today) {
    const candidates = [];

    FOLK_HOLIDAYS.forEach((holiday) => {
      if (holiday.dateRule === 'season') {
        return;
      }

      [today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]
        .forEach((year) => {
          const dates = getHolidayDates(holiday, year);
          if (!dates) return;

          if (dates.end >= today) {
            candidates.push({
              ...holiday,
              ...dates
            });
          }
        });
    });

    candidates.sort((a, b) => a.start - b.start);
    return candidates[0] || null;
  }

  function renderFolkCalendar() {
    if (folkCalendarList) {
      folkCalendarList.replaceChildren();

      FOLK_HOLIDAYS.forEach((holiday) => {
        const card = createElement('article', 'folk-holiday-card');
        const title = createElement('h3', '', holiday.name);
        const subtitle = createElement('p', 'folk-holiday-subtitle', holiday.ru);
        const description = createElement('p', '', holiday.description);

        let dateText = holiday.periodLabel || 'Дата зависит от местной традиции';

        if (holiday.dateRule !== 'season') {
          const dates = getHolidayDates(holiday, new Date().getFullYear());

          if (dates) {
            dateText = formatDateRange(dates.start, dates.end);
          }
        }

        const date = createElement('span', 'folk-holiday-date', dateText);

        card.append(title, subtitle, description, date);
        folkCalendarList.appendChild(card);
      });
    }

    if (nextFolkHoliday) {
      nextFolkHoliday.replaceChildren();

      const next = getNextHolidayInfo(new Date());

      if (next) {
        const daysLeft = Math.max(
          0,
          Math.ceil((next.start - new Date()) / 86400000)
        );

        nextFolkHoliday.append(
          createElement('span', 'eyebrow', 'Ближайший праздник по расчётному периоду'),
          createElement('h3', '', next.name),
          createElement('p', '', next.ru),
          createElement('p', '', formatDateRange(next.start, next.end)),
          createElement(
            'p',
            'folk-countdown',
            daysLeft === 0
              ? 'Праздничный период уже начался'
              : `До начала периода: ${daysLeft} дн.`
          ),
          createElement(
            'small',
            '',
            'Даты отражают расчётный период, а не универсальный календарь всех чувашских традиций.'
          )
        );
      } else {
        nextFolkHoliday.textContent =
          'Для ближайших праздников с плавающими датами требуется уточнение по местной традиции.';
      }
    }
  }

  renderFolkCalendar();

  /* -------------------------------------------------------
     АФИША
  ------------------------------------------------------- */

  const eventsList = $('eventsList');
  const eventsPeriod = $('eventsPeriod');

  function renderEvents() {
    if (!eventsList) return;

    eventsList.replaceChildren();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const limit = addDays(today, 14);

    const upcomingEvents = EVENTS
      .map((event) => ({
        ...event,
        startDate: parseDateKey(event.start),
        endDate: parseDateKey(event.end)
      }))
      .filter((event) => (
        event.startDate &&
        event.endDate &&
        event.endDate >= today &&
        event.startDate <= limit
      ))
      .sort((a, b) => a.startDate - b.startDate);

    if (eventsPeriod) {
      eventsPeriod.textContent =
        `События с ${formatDate(today, { day: 'numeric', month: 'long' })} по ${formatDate(limit, { day: 'numeric', month: 'long' })}`;
    }

    if (!upcomingEvents.length) {
      eventsList.appendChild(createElement(
        'p',
        'empty-state',
        'На ближайшие 14 дней в локальной подборке нет событий. Проверь актуальную афишу по ссылкам ниже.'
      ));

      eventsList.appendChild(
        createExternalLink(
          'https://www.tbank.ru/gorod/afisha/cheboksary/',
          'Открыть афишу Чебоксар ↗',
          'text-link'
        )
      );

      return;
    }

    upcomingEvents.forEach((event) => {
      const card = createElement('article', 'event-card');

      const dateBox = createElement('div', 'event-date');
      dateBox.append(
        createElement(
          'strong',
          '',
          String(event.startDate.getDate()).padStart(2, '0')
        ),
        createElement(
          'span',
          '',
          event.startDate.toLocaleDateString('ru-RU', { month: 'short' })
        )
      );

      const content = createElement('div', 'event-content');
      content.append(
        createElement('span', 'category-label', event.type),
        createElement('h3', '', event.title),
        createElement('p', '', event.description),
        createElement('p', 'event-place', `Место: ${event.place}`)
      );

      if (event.time) {
        content.appendChild(
          createElement('p', 'event-time', `Начало: ${event.time}`)
        );
      }

      if (event.endDate > event.startDate) {
        content.appendChild(
          createElement(
            'p',
            'event-time',
            `Период: ${formatDateRange(event.startDate, event.endDate)}`
          )
        );
      }

      content.appendChild(
        createExternalLink(
          event.url,
          `Проверить расписание · ${event.source} ↗`,
          'text-link'
        )
      );

      card.append(dateBox, content);
      eventsList.appendChild(card);
    });
  }

  renderEvents();

  /* -------------------------------------------------------
     ИНТЕРАКТИВНЫЙ КАЛЕНДАРЬ
  ------------------------------------------------------- */

  const calendarTitle = $('calendarTitle');
  const calendarGrid = $('calendarGrid');
  const calendarPrev = $('calendarPrev');
  const calendarNext = $('calendarNext');
  const calendarToday = $('calendarToday');
  const calendarSelectedDate = $('calendarSelectedDate');

  let calendarDate = new Date();
  calendarDate = new Date(
    calendarDate.getFullYear(),
    calendarDate.getMonth(),
    1
  );

  let selectedCalendarDate = new Date();

  const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

  function renderCalendar() {
    if (!calendarGrid) return;

    calendarGrid.replaceChildren();

    if (calendarTitle) {
      calendarTitle.textContent = calendarDate.toLocaleDateString('ru-RU', {
        month: 'long',
        year: 'numeric'
      });
    }

    WEEKDAYS.forEach((weekday) => {
      const heading = createElement('span', 'calendar-weekday', weekday);
      heading.setAttribute('aria-hidden', 'true');
      calendarGrid.appendChild(heading);
    });

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    // JavaScript: воскресенье = 0. Для календаря неделя начинается с понедельника.
    const offset = (firstDay.getDay() + 6) % 7;

    for (let i = 0; i < offset; i += 1) {
      const empty = createElement('span', 'calendar-empty');
      empty.setAttribute('aria-hidden', 'true');
      calendarGrid.appendChild(empty);
    }

    const today = new Date();
    const todayValue = dateKey(today);
    const selectedValue = dateKey(selectedCalendarDate);

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day);
      const value = dateKey(date);

      const button = createElement('button', 'calendar-day', String(day));
      button.type = 'button';
      button.dataset.date = value;
      button.setAttribute('aria-label', formatDate(date));

      if (value === todayValue) {
        button.classList.add('is-today');
        button.setAttribute('aria-current', 'date');
      }

      if (value === selectedValue) {
        button.classList.add('is-selected');
        button.setAttribute('aria-pressed', 'true');
      } else {
        button.setAttribute('aria-pressed', 'false');
      }

      const plansForDate = savedPlans.filter((plan) => plan.date === value);

      if (plansForDate.length) {
        button.classList.add('has-plan');
        button.title = `${plansForDate.length} сохранённых планов`;
      }

      button.addEventListener('click', () => {
        selectedCalendarDate = date;
        renderCalendar();
        updateSelectedCalendarDate();
      });

      calendarGrid.appendChild(button);
    }

    updateSelectedCalendarDate();
  }

  function updateSelectedCalendarDate() {
    if (!calendarSelectedDate) return;

    const selectedKey = dateKey(selectedCalendarDate);
    const plans = savedPlans.filter((plan) => plan.date === selectedKey);

    calendarSelectedDate.replaceChildren();

    calendarSelectedDate.appendChild(
      createElement(
        'strong',
        '',
        formatDate(selectedCalendarDate)
      )
    );

    if (!plans.length) {
      calendarSelectedDate.appendChild(
        createElement('p', '', 'На эту дату нет сохранённых прогулок.')
      );
      return;
    }

    plans.forEach((plan) => {
      const button = createElement('button', 'calendar-plan-link', plan.name);
      button.type = 'button';

      button.addEventListener('click', () => {
        loadPlanIntoEditor(plan);
      });

      calendarSelectedDate.appendChild(button);
    });
  }

  if (calendarPrev) {
    calendarPrev.addEventListener('click', () => {
      calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() - 1,
        1
      );

      renderCalendar();
    });
  }

  if (calendarNext) {
    calendarNext.addEventListener('click', () => {
      calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() + 1,
        1
      );

      renderCalendar();
    });
  }

  if (calendarToday) {
    calendarToday.addEventListener('click', () => {
      const now = new Date();

      calendarDate = new Date(now.getFullYear(), now.getMonth(), 1);
      selectedCalendarDate = now;

      renderCalendar();
    });
  }

  renderCalendar();

  /* -------------------------------------------------------
     ПОГОДА — OPEN-METEO
  ------------------------------------------------------- */

  const weatherWidget = $('weatherWidget');
  const weatherStatus = $('weatherStatus');
  const weatherTemperature = $('weatherTemperature');
  const weatherDescription = $('weatherDescription');
  const weatherWind = $('weatherWind');
  const weatherHumidity = $('weatherHumidity');
  const weatherIcon = $('weatherIcon');

  const WEATHER_CODES = {
    0: ['Ясно', '☀'],
    1: ['Преимущественно ясно', '🌤'],
    2: ['Переменная облачность', '⛅'],
    3: ['Пасмурно', '☁'],
    45: ['Туман', '🌫'],
    48: ['Изморозь и туман', '🌫'],
    51: ['Лёгкая морось', '🌦'],
    53: ['Морось', '🌦'],
    55: ['Сильная морось', '🌧'],
    61: ['Небольшой дождь', '🌧'],
    63: ['Дождь', '🌧'],
    65: ['Сильный дождь', '🌧'],
    71: ['Небольшой снег', '🌨'],
    73: ['Снег', '🌨'],
    75: ['Сильный снег', '❄'],
    80: ['Ливневый дождь', '🌦'],
    81: ['Ливень', '🌧'],
    82: ['Сильный ливень', '🌧'],
    95: ['Гроза', '⛈'],
    96: ['Гроза с градом', '⛈'],
    99: ['Сильная гроза с градом', '⛈']
  };

  function showWeatherFallback(message) {
    if (weatherTemperature) weatherTemperature.textContent = '—°';
    if (weatherDescription) {
      weatherDescription.textContent = 'Погода временно недоступна';
    }
    if (weatherWind) weatherWind.textContent = 'Ветер: —';
    if (weatherHumidity) weatherHumidity.textContent = 'Влажность: —';
    if (weatherIcon) weatherIcon.textContent = '☁';
    if (weatherStatus) {
      weatherStatus.textContent = message;
    }
  }

  async function loadWeather() {
    if (!weatherWidget) return;

    const latitude = 56.1439;
    const longitude = 47.2489;

    const url = new URL('https://api.open-meteo.com/v1/forecast');

    url.search = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
      timezone: 'Europe/Moscow',
      forecast_days: '1'
    }).toString();

    try {
      if (weatherStatus) weatherStatus.textContent = 'Загружаем погоду…';

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });

      if (!response.ok) {
        throw new Error(`Ошибка погодного сервиса: ${response.status}`);
      }

      const data = await response.json();
      const current = data.current;

      if (!current || typeof current.temperature_2m !== 'number') {
        throw new Error('Погодный сервис не вернул текущие данные.');
      }

      const code = Number(current.weather_code);
      const weather = WEATHER_CODES[code] || ['Условия не определены', '☁'];

      if (weatherTemperature) {
        weatherTemperature.textContent =
          `${Math.round(current.temperature_2m)}°`;
      }

      if (weatherDescription) {
        weatherDescription.textContent = weather[0];
      }

      if (weatherIcon) {
        weatherIcon.textContent = weather[1];
      }

      if (weatherWind) {
        weatherWind.textContent =
          `Ветер: ${Math.round(current.wind_speed_10m)} км/ч`;
      }

      if (weatherHumidity) {
        weatherHumidity.textContent =
          `Влажность: ${current.relative_humidity_2m}%`;
      }

      if (weatherStatus) {
        weatherStatus.textContent =
          `Обновлено: ${new Date().toLocaleTimeString('ru-RU', {
            hour: '2-digit',
            minute: '2-digit'
          })} · Источник: Open-Meteo`;
      }
    } catch (error) {
      console.warn('Не удалось загрузить погоду:', error);

      showWeatherFallback(
        'Не удалось получить прогноз. Проверь подключение к интернету или открой сайт позже. Источник: Open-Meteo.'
      );
    }
  }

  loadWeather();

  /* -------------------------------------------------------
     ДАТА ПОСЛЕДНЕГО ОБНОВЛЕНИЯ
  ------------------------------------------------------- */

  const lastUpdated = $('lastUpdated');

  if (lastUpdated) {
    lastUpdated.textContent = formatDate(new Date(), {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  /* -------------------------------------------------------
     ГЛАВНАЯ КНОПКА И ПЕРЕХОДЫ
  ------------------------------------------------------- */

  document.querySelectorAll('[data-scroll-to]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = $(button.dataset.scrollTo);

      if (target) {
        target.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
          block: 'start'
        });
      }
    });
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const targetId = link.getAttribute('href').slice(1);
      const target = $(targetId);

      if (!target) return;

      event.preventDefault();

      target.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'start'
      });

      if (targetId === 'planner' && !activePlanId && !draftPlaceIds.length) {
        if (planDateInput && !planDateInput.value) {
          planDateInput.value = todayKey;
        }
      }
    });
  });

  /* -------------------------------------------------------
     ПЕРВИЧНАЯ ОТРИСОВКА
  ------------------------------------------------------- */

  if (planDateInput && !planDateInput.value) {
    planDateInput.value = todayKey;
  }

  renderPlan();
  renderPlaces();
  renderSavedPlans();
  renderCalendar();

  if (placesGrid) {
    placesGrid.querySelectorAll('img').forEach((image) => {
      if (!image.complete) return;

      if (image.naturalWidth === 0) {
        image.dispatchEvent(new Event('error'));
      }
    });
  }

  console.info('Путеводитель по Чебоксарам загружен.');
});
