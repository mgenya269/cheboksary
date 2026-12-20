'use strict';

(() => {
  const STORAGE = {
    plans: 'cheboksary_saved_plans_v2',
    checklist: 'cheboksary_checklist_v2',
    visited: 'cheboksary_visited_v2',
    theme: 'cheboksary_theme_v1',
    accessibility: 'cheboksary_accessibility_v1'
  };

  const $ = (id) => document.getElementById(id);

  const readStorage = (key, fallback) => {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeStorage = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn('Не удалось сохранить данные:', error);
    }
  };

  const escapeHTML = (value) => String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[char]
  );

  const createElement = (tag, className = '', text = '') => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== '') element.textContent = text;
    return element;
  };

  const createExternalLink = (url, text, className = '') => {
    const link = createElement('a', className, text);
    link.href = url || '#';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  };

  const dateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const parseDateKey = (value) => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return dateKey(date) === value ? date : null;
  };

  const addDays = (date, amount) => {
    const result = new Date(date);
    result.setDate(result.getDate() + amount);
    return result;
  };

  const formatDate = (date, options = {}) => {
    return new Intl.DateTimeFormat('ru-RU', options).format(date);
  };

  const formatDateRange = (start, end) => {
    return `${formatDate(start, { day: 'numeric', month: 'long' })} — ${formatDate(end, {
      day: 'numeric',
      month: 'long'
    })}`;
  };

  const todayKey = dateKey(new Date());

  let DATA = null;
  let places = [];
  let folkHolidays = [];
  let events = [];
  let history = [];
  let details = [];
  let checklist = [];

  let savedPlans = readStorage(STORAGE.plans, []);
  let checklistDone = readStorage(STORAGE.checklist, []);
  let visitedPlaces = readStorage(STORAGE.visited, []);
  let draftPlaceIds = [];
  let activePlanId = null;
  let activeFilter = 'all';

  const normalizeData = (data) => {
    DATA = data || {};

    places = Array.isArray(DATA.places) ? DATA.places : [];
    folkHolidays = Array.isArray(DATA.folkHolidays) ? DATA.folkHolidays : [];
    events = Array.isArray(DATA.afisha) ? DATA.afisha : [];
    history = Array.isArray(DATA.history) ? DATA.history : [];
    details = Array.isArray(DATA.details) ? DATA.details : [];
    checklist = Array.isArray(DATA.checklist) ? DATA.checklist : [];

    places = places.map((place, index) => ({
      ...place,
      id: String(place.id || `place-${index + 1}`)
    }));
  };

  // ЗАГРУЗКА ДАННЫХ И АВТОМАТИЧЕСКОЙ АФИШИ

  const loadData = () => {
    const loadAfisha = () => {
      const baseData = window.CHEBOKSARY_DATA || {};

      fetch('afisha.json', { cache: 'no-store' })
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Ошибка загрузки afisha.json: ${response.status}`);
          }

          return response.json();
        })
        .then((afisha) => {
          if (!Array.isArray(afisha)) {
            throw new Error('afisha.json должен содержать массив событий');
          }

          window.CHEBOKSARY_DATA = {
            ...baseData,
            afisha
          };

          console.info(`Загружено событий из afisha.json: ${afisha.length}`);
        })
        .catch((error) => {
          console.warn(
            'Не удалось загрузить новую афишу. Используются старые данные:',
            error
          );

          window.CHEBOKSARY_DATA = baseData;
        })
        .finally(() => {
          normalizeData(window.CHEBOKSARY_DATA);
          init();
        });
    };

    if (window.CHEBOKSARY_DATA) {
      loadAfisha();
      return;
    }

    const script = document.createElement('script');
    script.src = 'data.js';

    script.onload = loadAfisha;

    script.onerror = () => {
      console.error('Не удалось загрузить data.js');
      const grid = $('placesGrid');

      if (grid) {
        grid.textContent =
          'Не удалось загрузить данные. Проверь наличие файла data.js.';
      }
    };

    document.head.appendChild(script);
  };

  const getPlace = (id) => places.find((place) => place.id === String(id));

  const getPlaceImage = (place) => {
    const imageMap = {
      'Монумент Матери-Покровительницы': 'g1-mother.jpg',
      'Набережная Чебоксарского залива и Световой мост': 'g2-bay.jpg',
      'Бульвар купца Ефремова': 'g3-boulevard.jpg',
      'Акатуй': 'g4-akatuy.jpg',
      'Московская набережная': 'g5-embankment.jpg',
      'Введенский собор': 'g6-sobor.jpg',
      'Памятник В. И. Чапаеву': 'g7-chapaev.jpg',
      'Чувашский художественный музей': 'g8-artmuseum.jpg',
      'Музей чувашской вышивки': 'g9-embroidery.jpg',
      'Музей Михаила Сеспеля': 'g10-sespel.jpg'
    };

    return imageMap[place.name] ||
      `https://picsum.photos/seed/cheboksary-${encodeURIComponent(place.name)}/800/600`;
  };

  const categoryIcons = {
    monument: '🗿',
    museum: '🏛️',
    park: '🌳',
    church: '⛪',
    sights: '📍'
  };

  const getCategoryName = (category) => ({
    sights: 'Достопримечательность',
    monument: 'Памятник',
    museum: 'Музей',
    park: 'Парк',
    church: 'Архитектура'
  })[category] || 'Место';

  const getCategoryLabel = (category) => {
    const icon = categoryIcons[category] || '';
    return icon ? `${icon} ${getCategoryName(category)}` : getCategoryName(category);
  };

  const getMapUrl = (place) => {
    if (Number.isFinite(place.lat) && Number.isFinite(place.lng)) {
      return `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=17/${place.lat}/${place.lng}`;
    }

    return `https://www.openstreetmap.org/search?query=${encodeURIComponent(place.name + ', Чебоксары')}`;
  };

  /* МЕСТА */

  function renderPlaces() {
    const grid = $('placesGrid');
    if (!grid) return;

    grid.replaceChildren();

    const filtered = places.filter((place) => {
      return activeFilter === 'all' || place.category === activeFilter;
    });

    if (!filtered.length) {
      grid.appendChild(createElement('p', 'empty-state', 'В этой категории пока нет мест.'));
      return;
    }

    filtered.forEach((place) => {
      const card = createElement('article', 'place-card');
      const imageWrap = createElement('div', 'place-card-image-wrap');
      const image = createElement('img', 'place-card-image');

      image.src = getPlaceImage(place);
      image.alt = place.name;
      image.loading = 'lazy';

      image.onerror = () => {
        image.onerror = null;
        image.src = `https://picsum.photos/seed/place-${encodeURIComponent(place.name)}/800/600`;
      };

      imageWrap.appendChild(image);

      const content = createElement('div', 'place-card-content');

      content.appendChild(createElement(
        'span',
        'category-label',
        getCategoryLabel(place.category)
      ));

      content.appendChild(createElement('h3', '', place.name));

      content.appendChild(createElement(
        'p',
        'place-card-description',
        place.description || 'Описание скоро появится.'
      ));

      if (place.address) {
        content.appendChild(createElement('p', 'place-address', place.address));
      }

      const actions = createElement('div', 'place-card-actions');

      const detailsButton = createElement('button', 'button button-secondary', 'Подробнее');
      detailsButton.type = 'button';
      detailsButton.addEventListener('click', () => openPlaceModal(place));

      const addButton = createElement('button', 'button button-primary', 'В план');
      addButton.type = 'button';
      addButton.addEventListener('click', () => addPlaceToPlan(place.id));

      actions.append(detailsButton, addButton);
      content.appendChild(actions);

      if (visitedPlaces.includes(place.id)) {
        content.appendChild(createElement('span', 'visited-label', 'Посещено'));
      }

      const visitedButton = createElement(
        'button',
        'text-button',
        visitedPlaces.includes(place.id) ? 'Отменить посещение' : 'Отметить посещённым'
      );

      visitedButton.type = 'button';
      visitedButton.addEventListener('click', () => toggleVisited(place.id));

      content.appendChild(visitedButton);

      card.append(imageWrap, content);
      grid.appendChild(card);
    });
  }

  function openPlaceModal(place) {
    const modal = $('placeModal');
    if (!modal) return;

    const image = $('modalImage');
    const category = $('modalCategory');
    const title = $('modalTitle');
    const description = $('modalDescription');
    const address = $('modalAddress');
    const mapLink = $('modalMapLink');

    if (image) {
      image.src = getPlaceImage(place);
      image.alt = place.name;
    }

    if (category) category.textContent = getCategoryLabel(place.category);
    if (title) title.textContent = place.name;
    if (description) description.textContent = place.description || '';
    if (address) address.textContent = place.address || '';

    if (mapLink) {
      mapLink.href = getMapUrl(place);
    }

    modal.hidden = false;
    document.body.classList.add('modal-open');

    const closeButton = $('modalClose');
    if (closeButton) closeButton.focus();
  }

  function closePlaceModal() {
    const modal = $('placeModal');
    if (modal) modal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function toggleVisited(id) {
    if (visitedPlaces.includes(id)) {
      visitedPlaces = visitedPlaces.filter((item) => item !== id);
    } else {
      visitedPlaces.push(id);
    }

    writeStorage(STORAGE.visited, visitedPlaces);
    renderPlaces();
  }

  /* ПЛАН МАРШРУТА */

  const planNameInput = $('planName');
  const planDateInput = $('planDate');

  function addPlaceToPlan(id) {
    if (draftPlaceIds.includes(id)) {
      setPlanStatus('Это место уже есть в маршруте.');
      return;
    }

    draftPlaceIds.push(id);
    activePlanId = null;
    renderPlan();
    setPlanStatus('Место добавлено в маршрут.');
  }

  function setPlanStatus(message) {
    const status = $('planStatus');
    if (status) status.textContent = message;
  }

  function renderPlan() {
    const list = $('routeList');
    const count = $('routeCount');
    const footer = $('routeFooter');
    const mapLink = $('routeMapLink');

    if (!list) return;

    list.replaceChildren();

    if (count) {
      count.textContent = `${draftPlaceIds.length} ${draftPlaceIds.length === 1 ? 'место' : 'места'}`;
    }

    if (!draftPlaceIds.length) {
      list.appendChild(createElement(
        'p',
        'empty-state',
        'Пока нет выбранных мест. Добавь их из каталога выше.'
      ));

      if (footer) footer.hidden = true;
      return;
    }

    draftPlaceIds.forEach((id, index) => {
      const place = getPlace(id);
      if (!place) return;

      const item = createElement('article', 'route-item');
      const number = createElement('span', 'route-number', String(index + 1));
      const info = createElement('div', 'route-info');

      info.append(
        createElement('strong', 'route-place-name', place.name),
        createElement('small', 'route-place-address', place.address || getCategoryName(place.category))
      );

      const controls = createElement('div', 'route-controls');

      const up = createElement('button', 'icon-button', '↑');
      up.type = 'button';
      up.disabled = index === 0;
      up.setAttribute('aria-label', 'Переместить выше');
      up.addEventListener('click', () => movePlace(index, -1));

      const down = createElement('button', 'icon-button', '↓');
      down.type = 'button';
      down.disabled = index === draftPlaceIds.length - 1;
      down.setAttribute('aria-label', 'Переместить ниже');
      down.addEventListener('click', () => movePlace(index, 1));

      const remove = createElement('button', 'icon-button', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', 'Удалить из маршрута');
      remove.addEventListener('click', () => removePlace(id));

      controls.append(up, down, remove);
      item.append(number, info, controls);
      list.appendChild(item);
    });

    if (footer) footer.hidden = false;

    if (mapLink) {
      const coordinates = draftPlaceIds
        .map(getPlace)
        .filter((place) => place && Number.isFinite(place.lat) && Number.isFinite(place.lng));

      if (coordinates.length) {
        const points = coordinates.map((place) => `${place.lat},${place.lng}`).join('/');
        mapLink.href = `https://www.google.com/maps/dir/${points}`;
      } else {
        mapLink.href = 'https://www.openstreetmap.org/';
      }
    }
  }

  function movePlace(index, direction) {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= draftPlaceIds.length) return;

    [draftPlaceIds[index], draftPlaceIds[newIndex]] =
      [draftPlaceIds[newIndex], draftPlaceIds[index]];

    renderPlan();
  }

  function removePlace(id) {
    draftPlaceIds = draftPlaceIds.filter((item) => item !== id);
    renderPlan();
  }

  function clearPlan() {
    draftPlaceIds = [];
    activePlanId = null;

    if (planNameInput) planNameInput.value = '';
    if (planDateInput) planDateInput.value = todayKey;

    renderPlan();
    setPlanStatus('Маршрут очищен.');
  }

  function savePlan() {
    if (!draftPlaceIds.length) {
      setPlanStatus('Сначала добавь хотя бы одно место.');
      return;
    }

    const name = planNameInput?.value.trim() || 'Моя прогулка';
    const date = planDateInput?.value || todayKey;

    const plan = {
      id: activePlanId || `plan-${Date.now()}`,
      name,
      date,
      placeIds: [...draftPlaceIds],
      updatedAt: new Date().toISOString()
    };

    const existingIndex = savedPlans.findIndex((item) => item.id === plan.id);

    if (existingIndex >= 0) {
      savedPlans[existingIndex] = plan;
    } else {
      savedPlans.unshift(plan);
    }

    activePlanId = plan.id;
    writeStorage(STORAGE.plans, savedPlans);
    renderSavedPlans();
    renderCalendar();
    setPlanStatus('План сохранён в этом браузере.');
  }

  function loadPlanIntoEditor(plan) {
    activePlanId = plan.id;
    draftPlaceIds = Array.isArray(plan.placeIds) ? [...plan.placeIds] : [];

    if (planNameInput) planNameInput.value = plan.name || '';
    if (planDateInput) planDateInput.value = plan.date || todayKey;

    renderPlan();
    setPlanStatus('План открыт для редактирования.');

    $('planner')?.scrollIntoView({ behavior: 'smooth' });
  }

  function deleteSavedPlan(id) {
    savedPlans = savedPlans.filter((plan) => plan.id !== id);

    if (activePlanId === id) activePlanId = null;

    writeStorage(STORAGE.plans, savedPlans);
    renderSavedPlans();
    renderCalendar();
  }

  function renderSavedPlans() {
    const list = $('savedPlansList');
    const total = $('historyTotal');

    if (total) total.textContent = String(savedPlans.length);
    if (!list) return;

    list.replaceChildren();

    if (!savedPlans.length) {
      list.appendChild(createElement('p', 'empty-state', 'Сохранённых прогулок пока нет.'));
      return;
    }

    savedPlans.forEach((plan) => {
      const item = createElement('article', 'saved-plan-item');
      const info = createElement('div', 'saved-plan-info');

      info.append(
        createElement('strong', '', plan.name),
        createElement('small', '', `${plan.date || 'Дата не указана'} · ${(plan.placeIds || []).length} мест`)
      );

      const actions = createElement('div', 'saved-plan-actions');

      const open = createElement('button', 'text-button', 'Открыть');
      open.type = 'button';
      open.addEventListener('click', () => loadPlanIntoEditor(plan));

      const remove = createElement('button', 'text-button', 'Удалить');
      remove.type = 'button';
      remove.addEventListener('click', () => deleteSavedPlan(plan.id));

      actions.append(open, remove);
      item.append(info, actions);
      list.appendChild(item);
    });
  }

  /* КАРТА — СУЩЕСТВУЮЩУЮ КАРТУ НЕ МЕНЯЕМ */

  function renderMapPlaces() {
    const list = $('mapPlaceList');
    if (!list) return;

    list.replaceChildren();

    places.slice(0, 8).forEach((place) => {
      const link = createExternalLink(
        getMapUrl(place),
        `${place.name} ↗`,
        'map-place-link'
      );

      list.appendChild(link);
    });
  }

  /* КАЛЕНДАРЬ НАРОДНЫХ ТРАДИЦИЙ */

  function getOrthodoxEaster(year) {
    const a = year % 4;
    const b = year % 7;
    const c = year % 19;
    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;
    const month = Math.floor((d + e + 114) / 31);
    const day = ((d + e + 114) % 31) + 1;

    const julian = new Date(Date.UTC(year, month - 1, day));
    julian.setUTCDate(julian.getUTCDate() + 13);

    return new Date(
      julian.getUTCFullYear(),
      julian.getUTCMonth(),
      julian.getUTCDate()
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
      const easter = getOrthodoxEaster(year);
      return {
        start: addDays(easter, holiday.startOffset),
        end: addDays(easter, holiday.endOffset)
      };
    }

    return null;
  }

  function renderFolkCalendar() {
    const list = $('holidayList');
    const nextName = $('nextHolidayName');
    const nextDate = $('nextHolidayDate');
    const nextDescription = $('nextHolidayDescription');
    const countdown = $('nextHolidayCountdown');

    if (list) {
      list.replaceChildren();

      folkHolidays.forEach((holiday) => {
        const card = createElement('article', 'folk-holiday-card');
        const name = createElement('h3', '', holiday.name);
        const subtitle = createElement('p', 'folk-holiday-subtitle', holiday.ru || '');
        const description = createElement('p', '', holiday.desc || holiday.description || '');

        let dateText = holiday.periodLabel || 'Сроки зависят от местной традиции';

        if (holiday.dateRule !== 'season') {
          const dates = getHolidayDates(holiday, new Date().getFullYear());
          if (dates) dateText = formatDateRange(dates.start, dates.end);
        }

        card.append(name, subtitle, description, createElement('span', 'folk-holiday-date', dateText));
        list.appendChild(card);
      });
    }

    const today = new Date();
    const upcoming = [];

    folkHolidays.forEach((holiday) => {
      if (holiday.dateRule === 'season') return;

      [today.getFullYear(), today.getFullYear() + 1].forEach((year) => {
        const dates = getHolidayDates(holiday, year);
        if (dates && dates.end >= today) {
          upcoming.push({ holiday, ...dates });
        }
      });
    });

    upcoming.sort((a, b) => a.start - b.start);
    const next = upcoming[0];

    if (nextName) nextName.textContent = next?.holiday.name || 'Календарь традиций';

    if (nextDate) {
      nextDate.textContent = next
        ? formatDateRange(next.start, next.end)
        : 'Даты зависят от местной традиции';
    }

    if (nextDescription) {
      nextDescription.textContent = next
        ? (next.holiday.desc || next.holiday.description || '')
        : 'Для некоторых традиций нет единой календарной даты.';
    }

    if (countdown) {
      countdown.textContent = next
        ? `До начала периода: ${Math.max(0, Math.ceil((next.start - today) / 86400000))} дн.`
        : 'Сроки могут различаться в зависимости от местности.';
    }
  }

  /* АФИША */

  function renderEvents() {
    const grid = $('afishaGrid');
    if (!grid) return;

    grid.replaceChildren();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const normalized = events.map((event) => ({
      ...event,
      date: event.date || event.start,
      description: event.desc || event.description || '',
      startDate: parseDateKey(event.date || event.start),
      endDate: parseDateKey(event.end || event.date || event.start)
    }));

    // Сначала оставляем только будущие события, затем выбираем пять ближайших.
    const upcoming = normalized
      .filter((event) => event.startDate && event.endDate && event.endDate >= today)
      .sort((a, b) => a.startDate - b.startDate)
      .slice(0, 5);

    if (!upcoming.length) {
      grid.appendChild(createElement(
        'p',
        'empty-state',
        'В локальной подборке нет подтверждённых будущих событий. Проверь актуальную афишу организаторов.'
      ));

      grid.appendChild(createExternalLink(
        'https://www.tbank.ru/gorod/afisha/cheboksary/',
        'Открыть афишу Чебоксар ↗',
        'text-link'
      ));

      return;
    }

    upcoming.forEach((event) => {
      const card = createElement('article', 'event-card');
      const dateBox = createElement('div', 'event-date');

      dateBox.append(
        createElement('strong', '', String(event.startDate.getDate()).padStart(2, '0')),
        createElement('span', '', formatDate(event.startDate, { month: 'short' }))
      );

      const content = createElement('div', 'event-content');

      content.append(
        createElement('span', 'category-label', event.type || 'Событие'),
        createElement('h3', '', event.title || 'Событие'),
        createElement('p', '', event.description),
        createElement('p', 'event-place', event.place || '')
      );

      if (event.time) {
        content.appendChild(createElement('p', 'event-time', `Начало: ${event.time}`));
      }

      if (event.price) {
        content.appendChild(createElement('p', 'event-price', `Цена: ${event.price}`));
      }

      if (event.url) {
        content.appendChild(createExternalLink(
          event.url,
          'Страница события / билеты ↗',
          'text-link'
        ));
      }

      card.append(dateBox, content);
      grid.appendChild(card);
    });
  }

  /* ИНТЕРАКТИВНЫЙ КАЛЕНДАРЬ */

  let calendarDate = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let selectedCalendarDate = new Date();

  function renderCalendar() {
    const grid = $('calendarGrid');
    const title = $('calendarTitle');
    if (!grid) return;

    grid.replaceChildren();

    if (title) {
      title.textContent = formatDate(calendarDate, {
        month: 'long',
        year: 'numeric'
      });
    }

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const offset = (firstDay.getDay() + 6) % 7;

    for (let i = 0; i < offset; i += 1) {
      grid.appendChild(createElement('span', 'calendar-empty'));
    }

    const today = dateKey(new Date());
    const selected = dateKey(selectedCalendarDate);

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month, day);
      const key = dateKey(date);
      const button = createElement('button', 'calendar-day', String(day));

      button.type = 'button';
      button.dataset.date = key;
      button.setAttribute('aria-label', formatDate(date));
      button.setAttribute('aria-pressed', String(key === selected));

      if (key === today) {
        button.classList.add('is-today');
        button.setAttribute('aria-current', 'date');
      }

      if (key === selected) button.classList.add('is-selected');

      if (savedPlans.some((plan) => plan.date === key)) {
        button.classList.add('has-plan');
        button.title = 'Есть сохранённый маршрут';
      }

      button.addEventListener('click', () => {
        selectedCalendarDate = date;
        renderCalendar();
        renderCalendarDetails();
      });

      grid.appendChild(button);
    }

    renderCalendarDetails();
  }

  function renderCalendarDetails() {
    const selectedTitle = $('calendarSelectedDate');
    const detailsBox = $('calendarDayDetails');
    if (!detailsBox) return;

    if (selectedTitle) {
      selectedTitle.textContent = formatDate(selectedCalendarDate, {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }

    detailsBox.replaceChildren();

    const key = dateKey(selectedCalendarDate);
    const plans = savedPlans.filter((plan) => plan.date === key);

    if (!plans.length) {
      detailsBox.appendChild(createElement(
        'p',
        'empty-state',
        'На эту дату нет сохранённых прогулок.'
      ));
      return;
    }

    plans.forEach((plan) => {
      const button = createElement('button', 'calendar-plan-link', plan.name);
      button.type = 'button';
      button.addEventListener('click', () => loadPlanIntoEditor(plan));
      detailsBox.appendChild(button);
    });
  }

  /* ИСТОРИЯ ГОРОДА И ДЕТАЛИ */

  function renderHistory() {
    const timeline = $('timeline');
    if (!timeline) return;

    timeline.replaceChildren();

    history.forEach((item) => {
      const card = createElement('article', 'timeline-item');

      card.append(
        createElement('span', 'timeline-year', item.year),
        createElement('h3', '', item.event),
        createElement('p', '', item.desc || item.description || '')
      );

      timeline.appendChild(card);
    });
  }

  function renderDetails() {
    const grid = $('detailsGrid');
    if (!grid) return;

    grid.replaceChildren();

    details.forEach((item) => {
      const card = createElement('article', 'detail-card');

      card.append(
        createElement('h3', '', item.title),
        createElement('p', '', item.text)
      );

      grid.appendChild(card);
    });
  }

  /* ЧЕК-ЛИСТ */

  function renderChecklist() {
    const list = $('checklistList');
    const status = $('checklistStatus');
    const percent = $('checklistPercent');
    const progress = $('checklistProgressFill');
    const achievement = $('checklistAchievement');

    if (!list) return;

    list.replaceChildren();

    checklist.forEach((item) => {
      const label = createElement('label', 'checklist-item');
      const checkbox = document.createElement('input');

      checkbox.type = 'checkbox';
      checkbox.checked = checklistDone.includes(item.id);

      const text = createElement('span', '', item.text);
      label.append(checkbox, text);

      checkbox.addEventListener('change', () => {
        if (checkbox.checked && !checklistDone.includes(item.id)) {
          checklistDone.push(item.id);
        } else {
          checklistDone = checklistDone.filter((id) => id !== item.id);
        }

        writeStorage(STORAGE.checklist, checklistDone);
        renderChecklist();
      });

      list.appendChild(label);
    });

    const completed = checklist.filter((item) => checklistDone.includes(item.id)).length;
    const total = checklist.length;
    const value = total ? Math.round((completed / total) * 100) : 0;

    if (status) status.textContent = `${completed} из ${total} выполнено`;
    if (percent) percent.textContent = `${value}%`;
    if (progress) progress.style.width = `${value}%`;

    if (achievement) {
      achievement.textContent = value === 100
        ? 'Отлично! Ты выполнил весь туристический чек-лист.'
        : value >= 50
          ? 'Уже половина пути — продолжай открывать город!'
          : 'Отмечай выполненные пункты по мере знакомства с городом.';
    }
  }

  /* ПОГОДА — OPEN-METEO */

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

  async function loadWeather() {
    const temperature = $('weatherTemperature');
    const description = $('weatherDescription');
    const icon = $('weatherIcon');
    const feels = $('weatherFeelsLike');
    const wind = $('weatherWind');
    const humidity = $('weatherHumidity');
    const status = $('weatherStatus');

    if (!temperature) return;

    try {
      if (status) status.textContent = 'Загружаем погоду…';

      const params = new URLSearchParams({
        latitude: '56.1439',
        longitude: '47.2489',
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
        timezone: 'Europe/Moscow'
      });

      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?${params}`
      );

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      const current = data.current;

      if (!current) throw new Error('Нет текущих погодных данных');

      const weather = WEATHER_CODES[current.weather_code] || ['Условия не определены', '☁'];

      temperature.textContent = `${Math.round(current.temperature_2m)}°`;
      if (description) description.textContent = weather[0];
      if (icon) icon.textContent = weather[1];
      if (feels) feels.textContent = `${Math.round(current.apparent_temperature)}°`;
      if (wind) wind.textContent = `${Math.round(current.wind_speed_10m)} км/ч`;
      if (humidity) humidity.textContent = `${current.relative_humidity_2m}%`;

      if (status) {
        status.textContent = `Обновлено: ${formatDate(new Date(), {
          hour: '2-digit',
          minute: '2-digit'
        })} · Источник: Open-Meteo`;
      }
    } catch (error) {
      console.warn('Погода недоступна:', error);

      temperature.textContent = '—°';
      if (description) description.textContent = 'Погода временно недоступна';
      if (icon) icon.textContent = '☁';
      if (feels) feels.textContent = '—';
      if (wind) wind.textContent = '—';
      if (humidity) humidity.textContent = '—';
      if (status) status.textContent = 'Не удалось получить данные. Попробуй позже.';
    }
  }

  /* ТЕМА */

  function initTheme() {
    const button = $('themeToggle');
    const savedTheme = readStorage(STORAGE.theme, 'light');
    const theme = savedTheme === 'dark' ? 'dark' : 'light';

    document.documentElement.dataset.theme = theme;
    document.body.classList.toggle('dark-theme', theme === 'dark');

    if (!button) return;

    button.setAttribute('aria-label', 'Сменить тему');
    button.setAttribute('title', 'Сменить тему');

    button.addEventListener('click', () => {
      const next = document.body.classList.contains('dark-theme') ? 'light' : 'dark';

      document.documentElement.dataset.theme = next;
      document.body.classList.toggle('dark-theme', next === 'dark');
      writeStorage(STORAGE.theme, next);

      button.setAttribute('aria-label', 'Сменить тему');
      button.setAttribute(
        'title',
        next === 'dark' ? 'Сменить на светлую тему' : 'Сменить на тёмную тему'
      );
    });
  }

  /* ДОСТУПНОСТЬ */

  function initAccessibility() {
    const panel = $('accessibilityPanel');
    const toggle = $('accessibilityToggle');
    const close = $('accessibilityClose');
    const apply = $('accessibilityApply');
    const reset = $('accessibilityReset');
    const master = $('accessibilityMaster');

    const inputs = {
      largeText: $('accessibilityLargeText'),
      contrast: $('accessibilityContrast'),
      controls: $('accessibilityControls'),
      motion: $('accessibilityMotion'),
      decorations: $('accessibilityDecorations')
    };

    const saved = readStorage(STORAGE.accessibility, {});

    Object.entries(inputs).forEach(([key, input]) => {
      if (input) input.checked = Boolean(saved[key]);
    });

    const syncMaster = () => {
      if (!master) return;

      const available = Object.values(inputs).filter(Boolean);

      master.checked = available.length > 0 && available.every((input) => input.checked);
      master.indeterminate = available.some((input) => input.checked) && !master.checked;
    };

    const applySettings = () => {
      const root = document.documentElement;

      root.classList.toggle('accessibility-large-text', Boolean(inputs.largeText?.checked));
      root.classList.toggle('accessibility-high-contrast', Boolean(inputs.contrast?.checked));
      root.classList.toggle('accessibility-large-controls', Boolean(inputs.controls?.checked));
      root.classList.toggle('accessibility-reduced-motion', Boolean(inputs.motion?.checked));
      root.classList.toggle('accessibility-no-decorations', Boolean(inputs.decorations?.checked));

      writeStorage(STORAGE.accessibility, {
        largeText: Boolean(inputs.largeText?.checked),
        contrast: Boolean(inputs.contrast?.checked),
        controls: Boolean(inputs.controls?.checked),
        motion: Boolean(inputs.motion?.checked),
        decorations: Boolean(inputs.decorations?.checked)
      });

      syncMaster();
    };

    applySettings();

    master?.addEventListener('change', () => {
      Object.values(inputs).forEach((input) => {
        if (input) input.checked = master.checked;
      });

      applySettings();
    });

    Object.values(inputs).forEach((input) => {
      input?.addEventListener('change', applySettings);
    });

    apply?.addEventListener('click', () => {
      applySettings();

      if (panel) panel.hidden = true;
      toggle?.setAttribute('aria-expanded', 'false');
    });

    reset?.addEventListener('click', () => {
      Object.values(inputs).forEach((input) => {
        if (input) input.checked = false;
      });

      applySettings();
    });

    toggle?.setAttribute('aria-label', 'Режим для слабовидящих');

    toggle?.addEventListener('click', () => {
      if (!panel) return;

      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));

      if (!panel.hidden) {
        panel.querySelector('input, button')?.focus();
      }
    });

    close?.addEventListener('click', () => {
      if (panel) panel.hidden = true;

      toggle?.setAttribute('aria-expanded', 'false');
      toggle?.focus();
    });
  }

  /* МОБИЛЬНОЕ МЕНЮ */

  function initMenu() {
    const toggle = $('menuToggle');
    const menu = $('navMenu');

    if (!toggle || !menu) return;

    toggle.addEventListener('click', () => {
      const opened = toggle.getAttribute('aria-expanded') !== 'true';

      toggle.setAttribute('aria-expanded', String(opened));
      menu.classList.toggle('is-open', opened);
    });

    menu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', 'false');
        menu.classList.remove('is-open');
      });
    });
  }

  /* ФИЛЬТРЫ */

  function initFilters() {
    const filters = $('placeFilters');
    if (!filters) return;

    filters.addEventListener('click', (event) => {
      const button = event.target.closest('[data-filter]');
      if (!button) return;

      activeFilter = button.dataset.filter;

      filters.querySelectorAll('[data-filter]').forEach((item) => {
        const active = item === button;

        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });

      renderPlaces();
    });
  }

  /* КНОПКИ И НАВИГАЦИЯ */

  function initControls() {
    $('newPlanBtn')?.addEventListener('click', clearPlan);
    $('clearPlanBtn')?.addEventListener('click', clearPlan);
    $('savePlanBtn')?.addEventListener('click', savePlan);

    $('calendarPrev')?.addEventListener('click', () => {
      calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() - 1,
        1
      );

      renderCalendar();
    });

    $('calendarNext')?.addEventListener('click', () => {
      calendarDate = new Date(
        calendarDate.getFullYear(),
        calendarDate.getMonth() + 1,
        1
      );

      renderCalendar();
    });

    $('modalClose')?.addEventListener('click', closePlaceModal);

    $('placeModal')?.addEventListener('click', (event) => {
      if (event.target.matches('[data-modal-close]')) closePlaceModal();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closePlaceModal();
    });

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (event) => {
        const id = link.getAttribute('href').slice(1);
        const target = $(id);

        if (!target) return;

        event.preventDefault();

        target.scrollIntoView({
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
          block: 'start'
        });
      });
    });

    const toTop = $('toTop');

    window.addEventListener('scroll', () => {
      if (toTop) {
        toTop.classList.toggle('is-visible', window.scrollY > 500);
      }
    }, { passive: true });

    toTop?.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth'
      });
    });
  }

  /* ИНИЦИАЛИЗАЦИЯ */

  function init() {
    if (window.__cheboksaryInitialized) return;
    window.__cheboksaryInitialized = true;

    if (!Array.isArray(savedPlans)) savedPlans = [];
    if (!Array.isArray(checklistDone)) checklistDone = [];
    if (!Array.isArray(visitedPlaces)) visitedPlaces = [];

    if (planDateInput && !planDateInput.value) {
      planDateInput.value = todayKey;
    }

    initTheme();
    initAccessibility();
    initMenu();
    initFilters();
    initControls();

    renderPlaces();
    renderPlan();
    renderSavedPlans();
    renderMapPlaces();
    renderFolkCalendar();
    renderEvents();
    renderCalendar();
    renderHistory();
    renderDetails();
    renderChecklist();

    loadWeather();

    const year = $('footerYear');
    if (year) year.textContent = String(new Date().getFullYear());

    console.info('Путеводитель по Чебоксарам загружен.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadData, { once: true });
  } else {
    loadData();
  }
})();
