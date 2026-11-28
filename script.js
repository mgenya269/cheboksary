'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // ===== ДАННЫЕ =====

  const SITE_DATA = window.CHEBOKSARY_DATA;

  if (!SITE_DATA) {
    console.error('Не загружен data.js');
    return;
  }

  const PLACES = Array.isArray(SITE_DATA.places)
    ? SITE_DATA.places
    : [];

  const FOLK_HOLIDAYS = Array.isArray(SITE_DATA.folkHolidays)
    ? SITE_DATA.folkHolidays
    : [];

  const CATEGORY_ICONS = {
    monument: '🗿',
    museum: '🏛️',
    park: '🌳',
    church: '⛪',
    sights: '📍'
  };

  // ===== МОБИЛЬНОЕ МЕНЮ =====

  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');

  const navLinks = document.querySelectorAll(
    'nav a[href^="#"]'
  );

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('show');

      menuToggle.setAttribute(
        'aria-label',
        isOpen ? 'Закрыть меню' : 'Открыть меню'
      );
    });
  }

  navLinks.forEach(link => {
    link.addEventListener('click', event => {
      const href = link.getAttribute('href');
      const target = href
        ? document.querySelector(href)
        : null;

      if (!target) return;

      event.preventDefault();

      target.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });

      navLinks.forEach(item => {
        item.classList.remove('active');
      });

      link.classList.add('active');

      if (navMenu) {
        navMenu.classList.remove('show');
      }
    });
  });

  // ===== ТЁМНАЯ ТЕМА =====

  const themeToggle = document.getElementById('themeToggle');

  let savedTheme = null;

  try {
    savedTheme = localStorage.getItem('theme');
  } catch (error) {
    console.warn('Не удалось прочитать тему:', error);
  }

  if (savedTheme === 'dark') {
    document.body.classList.add('dark-theme');
  }

  if (themeToggle) {
    themeToggle.textContent =
      document.body.classList.contains('dark-theme')
        ? '☀️'
        : '🌙';

    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-theme');

      const isDark = document.body.classList.contains(
        'dark-theme'
      );

      themeToggle.textContent = isDark ? '☀️' : '🌙';

      try {
        localStorage.setItem(
          'theme',
          isDark ? 'dark' : 'light'
        );
      } catch (error) {
        console.warn('Не удалось сохранить тему:', error);
      }
    });
  }

  // ===== АУДИОГИД =====

  const audioDaySelect = document.getElementById('audioDaySelect');
  const audioRateSelect = document.getElementById('audioRateSelect');
  const audioPlayBtn = document.getElementById('audioPlayBtn');
  const audioPauseBtn = document.getElementById('audioPauseBtn');
  const audioResumeBtn = document.getElementById('audioResumeBtn');
  const audioStopBtn = document.getElementById('audioStopBtn');
  const audioDayName = document.getElementById('audioDayName');
  const audioStateText = document.getElementById('audioStateText');

  const speechSupported =
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  let audioSession = null;
  let isPlaying = false;
  let isPaused = false;
  let audioStartRequest = 0;

  function setAudioState(message) {
    if (audioStateText) {
      audioStateText.textContent = message;
    }
  }

  function setAudioButtons() {
    if (!audioPlayBtn) return;

    const dayChosen = !!(
      audioDaySelect &&
      audioDaySelect.value !== ''
    );

    if (audioPlayBtn) {
      audioPlayBtn.disabled =
        !speechSupported || !dayChosen || isPlaying;
    }

    if (audioPauseBtn) {
      audioPauseBtn.disabled =
        !speechSupported || !isPlaying || isPaused;
    }

    if (audioResumeBtn) {
      audioResumeBtn.disabled =
        !speechSupported || !isPaused;
    }

    if (audioStopBtn) {
      audioStopBtn.disabled =
        !speechSupported || (!isPlaying && !isPaused);
    }
  }

  function stripForSpeech(value) {
    return String(value || '')
      .replace(/\([^)]*\)/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(
        /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu,
        ''
      )
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pickRussianVoice() {
    if (!speechSupported) return null;

    const voices = window.speechSynthesis.getVoices();

    const russianVoices = voices.filter(voice => {
      return (
        voice.lang &&
        voice.lang.toLowerCase().startsWith('ru')
      );
    });

    if (!russianVoices.length) return null;

    return (
      russianVoices.find(voice =>
        /google/i.test(voice.name)
      ) ||
      russianVoices.find(voice =>
        /milena|elena|alyona|alena|yuri|alexander|katya|tatyana/i.test(
          voice.name
        )
      ) ||
      russianVoices.find(voice => voice.localService) ||
      russianVoices[0]
    );
  }

  function buildDaySpeech(dayNumber) {
    const card = document.getElementById(
      'day-' + dayNumber
    );

    if (!card) return null;

    const titleElement = card.querySelector('h3');

    if (!titleElement) return null;

    const title = stripForSpeech(
      titleElement.textContent.replace(/📅/g, '')
    );

    const items = Array.from(
      card.querySelectorAll('li')
    )
      .map(item => stripForSpeech(item.textContent))
      .filter(Boolean);

    if (!items.length) return null;

    return {
      title,
      sentences: [
        title + '.',
        ...items.map(item => item + '.')
      ]
    };
  }

  function finishAudio(message) {
    audioSession = null;
    isPlaying = false;
    isPaused = false;

    setAudioButtons();
    setAudioState(message);
  }

  function speakChunk(session) {
    if (!speechSupported) return;

    if (!session || audioSession !== session) return;

    if (session.paused) return;

    if (session.index >= session.sentences.length) {
      finishAudio('Озвучка завершена');
      return;
    }

    const voice = pickRussianVoice();

    if (!voice) {
      finishAudio('Русский голос недоступен');
      return;
    }

    const sentence = session.sentences[session.index];
    const startPosition = session.charIndex || 0;

    const remainingText = sentence.slice(startPosition);

    if (!remainingText) {
      session.index += 1;
      session.charIndex = 0;
      speakChunk(session);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(
      remainingText
    );

    utterance.lang = 'ru-RU';
    utterance.voice = voice;

    utterance.rate = audioRateSelect
      ? Number(audioRateSelect.value) || 0.95
      : 0.95;

    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onboundary = event => {
      if (audioSession !== session || session.paused) {
        return;
      }

      if (typeof event.charIndex === 'number') {
        session.charIndex =
          startPosition + event.charIndex;
      }
    };

    utterance.onend = () => {
      if (audioSession !== session || session.paused) {
        return;
      }

      session.index += 1;
      session.charIndex = 0;

      speakChunk(session);
    };

    utterance.onerror = event => {
      if (audioSession !== session || session.paused) {
        return;
      }

      if (
        event.error === 'canceled' ||
        event.error === 'interrupted'
      ) {
        return;
      }

      finishAudio('Ошибка воспроизведения речи');
    };

    window.speechSynthesis.speak(utterance);
  }

  function stopCurrentAudio() {
    audioStartRequest++;

    if (speechSupported) {
      window.speechSynthesis.cancel();
    }

    audioSession = null;
    isPlaying = false;
    isPaused = false;

    setAudioButtons();
  }

  function startAudioWhenVoiceReady(session, attempt) {
    if (audioSession !== session) return;

    const voice = pickRussianVoice();

    if (voice) {
      setAudioState('Озвучивается: ' + session.title);
      speakChunk(session);
      return;
    }

    if (attempt < 10) {
      window.setTimeout(() => {
        startAudioWhenVoiceReady(
          session,
          attempt + 1
        );
      }, 300);

      return;
    }

    finishAudio('Русский голос не найден в браузере');
  }

  if (audioDaySelect) {
    audioDaySelect.addEventListener('change', () => {
      stopCurrentAudio();

      const day = audioDaySelect.value;

      if (!day) {
        if (audioDayName) {
          audioDayName.textContent = 'День не выбран';
        }

        setAudioState('Готово к воспроизведению');
        return;
      }

      const speech = buildDaySpeech(Number(day));

      if (audioDayName) {
        audioDayName.textContent = speech
          ? speech.title
          : 'День ' + day;
      }

      setAudioState('Готово к воспроизведению');
      setAudioButtons();
    });
  }

  if (audioPlayBtn) {
    audioPlayBtn.addEventListener('click', () => {
      if (!speechSupported || !audioDaySelect) return;

      const day = audioDaySelect.value;

      if (!day) {
        setAudioState('Сначала выберите день маршрута');
        return;
      }

      const speech = buildDaySpeech(Number(day));

      if (!speech) {
        setAudioState('Не удалось прочитать маршрут');
        return;
      }

      stopCurrentAudio();

      const session = {
        title: speech.title,
        sentences: speech.sentences,
        index: 0,
        charIndex: 0,
        paused: false
      };

      audioSession = session;
      isPlaying = true;
      isPaused = false;

      setAudioButtons();
      setAudioState('Подготовка озвучки...');

      startAudioWhenVoiceReady(session, 0);
    });
  }

  if (audioPauseBtn) {
    audioPauseBtn.addEventListener('click', () => {
      if (
        !speechSupported ||
        !audioSession ||
        !isPlaying ||
        isPaused
      ) {
        return;
      }

      audioSession.paused = true;
      isPaused = true;

      window.speechSynthesis.cancel();

      setAudioButtons();
      setAudioState('Пауза');
    });
  }

  if (audioResumeBtn) {
    audioResumeBtn.addEventListener('click', () => {
      if (
        !speechSupported ||
        !audioSession ||
        !isPaused
      ) {
        return;
      }

      audioSession.paused = false;
      isPaused = false;

      setAudioButtons();
      setAudioState(
        'Озвучивается: ' + audioSession.title
      );

      window.setTimeout(() => {
        if (
          audioSession &&
          !audioSession.paused
        ) {
          speakChunk(audioSession);
        }
      }, 100);
    });
  }

  if (audioStopBtn) {
    audioStopBtn.addEventListener('click', () => {
      stopCurrentAudio();
      setAudioState('Воспроизведение остановлено');
    });
  }

  if (audioRateSelect) {
    audioRateSelect.addEventListener('change', () => {
      if (
        !speechSupported ||
        !audioSession ||
        !isPlaying ||
        isPaused
      ) {
        return;
      }

      const session = audioSession;

      // Сначала останавливаем текущую фразу,
      // сохраняя позицию последнего события onboundary.

      session.paused = true;
      isPaused = true;

      window.speechSynthesis.cancel();

      window.setTimeout(() => {
        if (audioSession !== session) return;

        session.paused = false;
        isPaused = false;

        setAudioButtons();
        setAudioState(
          'Озвучивается: ' + session.title
        );

        speakChunk(session);
      }, 120);
    });
  }

  if (!speechSupported) {
    setAudioState(
      'Этот браузер не поддерживает озвучивание'
    );
  }

  setAudioButtons();

  // ===== КАРТА =====

  const mapElement = document.getElementById('placesMap');
  const mapDayFilter = document.getElementById('mapDayFilter');

  if (mapElement && window.maplibregl) {
    let map;
    let markers = [];
    let mapReady = false;

    try {
      map = new maplibregl.Map({
        container: 'placesMap',
        style: 'https://tiles.openfreemap.org/styles/liberty',
        center: [47.247, 56.147],
        zoom: 12.4,
        attributionControl: false
      });

      map.addControl(
        new maplibregl.NavigationControl({
          showCompass: false
        }),
        'top-right'
      );

      map.addControl(
        new maplibregl.AttributionControl({
          compact: true,
          customAttribution:
            '<a href="https://openfreemap.org" target="_blank" rel="noopener">© OpenFreeMap</a> · ' +
            '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'
        }),
        'bottom-right'
      );

      function clearMarkers() {
        markers.forEach(marker => marker.remove());
        markers = [];
      }

      function renderMapMarkers() {
        if (!mapReady) return;

        clearMarkers();

        const selectedDay = mapDayFilter
          ? mapDayFilter.value
          : 'all';

        const visiblePlaces = PLACES.filter(place => {
          const validCoordinates =
            Number.isFinite(Number(place.lat)) &&
            Number.isFinite(Number(place.lng));

          const matchesDay =
            selectedDay === 'all' ||
            String(place.day) === selectedDay;

          return validCoordinates && matchesDay;
        });

        if (!visiblePlaces.length) return;

        const bounds = new maplibregl.LngLatBounds();

        visiblePlaces.forEach(place => {
          const markerElement = document.createElement('div');

          markerElement.className =
            'map-marker cat-' + place.category;

          markerElement.textContent =
            CATEGORY_ICONS[place.category] || '📍';

          markerElement.title = place.name;

          const popupContent = document.createElement('div');

          const title = document.createElement('div');
          title.className = 'map-popup-title';
          title.textContent = place.name;

          const description = document.createElement('div');
          description.textContent = place.description || '';

          const meta = document.createElement('div');
          meta.className = 'map-popup-meta';
          meta.textContent =
            (place.address || '') +
            ' · День ' +
            place.day;

          popupContent.append(
            title,
            description,
            meta
          );

          const popup = new maplibregl.Popup({
            offset: 36,
            maxWidth: '280px'
          }).setDOMContent(popupContent);

          const coordinates = [
            Number(place.lng),
            Number(place.lat)
          ];

          const marker = new maplibregl.Marker({
            element: markerElement
          })
            .setLngLat(coordinates)
            .setPopup(popup)
            .addTo(map);

          markers.push(marker);
          bounds.extend(coordinates);
        });

        if (visiblePlaces.length === 1) {
          const place = visiblePlaces[0];

          map.flyTo({
            center: [
              Number(place.lng),
              Number(place.lat)
            ],
            zoom: 14.5,
            duration: 500
          });
        } else {
          map.fitBounds(bounds, {
            padding: {
              top: 60,
              bottom: 60,
              left: 40,
              right: 40
            },
            maxZoom: 14,
            duration: 500
          });
        }
      }

      if (mapDayFilter) {
        mapDayFilter.addEventListener(
          'change',
          renderMapMarkers
        );
      }

      document.querySelectorAll('.map-link').forEach(link => {
        link.addEventListener('click', event => {
          event.preventDefault();

          const day = link.dataset.day;

          if (mapDayFilter) {
            mapDayFilter.value = day;
            renderMapMarkers();
          }

          const mapSection = document.getElementById(
            'places-map'
          );

          if (mapSection) {
            mapSection.scrollIntoView({
              behavior: 'smooth',
              block: 'start'
            });
          }

          window.setTimeout(() => {
            if (map) map.resize();
          }, 350);
        });
      });

      map.on('load', () => {
        mapReady = true;

        map.resize();
        renderMapMarkers();
      });

      map.on('error', event => {
        console.warn(
          'Ошибка карты или загрузки тайлов:',
          event.error || event
        );
      });

      if ('ResizeObserver' in window) {
        const resizeObserver = new ResizeObserver(() => {
          if (map) map.resize();
        });

        resizeObserver.observe(mapElement);
      }

    } catch (error) {
      console.error('Не удалось создать карту:', error);

      mapElement.textContent =
        'Не удалось загрузить карту. Проверьте подключение к интернету.';
    }

  } else if (mapElement) {
    mapElement.textContent =
      'Библиотека карты не загрузилась. Проверьте подключение к интернету.';
  }

  // ===== ФИЛЬТР ГАЛЕРЕИ =====

  const filterButtons = document.querySelectorAll(
    '.filters button'
  );

  const galleryItems = document.querySelectorAll(
    '.gallery-item'
  );

  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      filterButtons.forEach(item => {
        item.classList.remove('active');
      });

      button.classList.add('active');

      const filter = button.dataset.filter;

      galleryItems.forEach(item => {
        const visible =
          filter === 'all' ||
          item.dataset.cat === filter;

        item.style.display = visible ? 'flex' : 'none';
      });
    });
  });

  // ===== МОДАЛЬНОЕ ОКНО ГАЛЕРЕИ =====

  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalBig = document.getElementById('modalBig');
  const modalClose = document.getElementById('modalClose');

  let lastGalleryItem = null;

  if (
    modal &&
    modalTitle &&
    modalDesc &&
    modalBig &&
    modalClose
  ) {
    function openGalleryModal(item) {
      lastGalleryItem = item;

      modalTitle.textContent = item.dataset.title || '';
      modalDesc.textContent = item.dataset.desc || '';

      const photoClass = Array.from(
        item.classList
      ).find(name => /^g\d+$/.test(name));

      modalBig.className =
        'big ' + (photoClass || '');

      modal.classList.add('open');
      modalClose.focus();
    }

    function closeGalleryModal() {
      modal.classList.remove('open');

      if (lastGalleryItem) {
        lastGalleryItem.focus();
      }
    }

    galleryItems.forEach(item => {
      item.addEventListener('click', () => {
        openGalleryModal(item);
      });

      item.addEventListener('keydown', event => {
        if (
          event.key === 'Enter' ||
          event.key === ' '
        ) {
          event.preventDefault();
          openGalleryModal(item);
        }
      });
    });

    modalClose.addEventListener(
      'click',
      closeGalleryModal
    );

    modal.addEventListener('click', event => {
      if (event.target === modal) {
        closeGalleryModal();
      }
    });

    document.addEventListener('keydown', event => {
      if (
        event.key === 'Escape' &&
        modal.classList.contains('open')
      ) {
        closeGalleryModal();
      }
    });
  }

  // ===== АНИМАЦИИ ПРИ ПРОКРУТКЕ =====

  const fadeElements = document.querySelectorAll('.fade-in');

  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add(
      'js-animations'
    );

    const fadeObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            fadeObserver.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08
      }
    );

    fadeElements.forEach(element => {
      fadeObserver.observe(element);
    });

  } else {
    fadeElements.forEach(element => {
      element.classList.add('visible');
    });
  }

  // ===== КНОПКА НАВЕРХ =====

  const toTopBtn = document.getElementById('toTop');

  if (toTopBtn) {
    function updateToTopButton() {
      toTopBtn.classList.toggle(
        'visible',
        window.scrollY > 400
      );
    }

    window.addEventListener(
      'scroll',
      updateToTopButton,
      { passive: true }
    );

    updateToTopButton();

    toTopBtn.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  // ===== ВОЗРАСТ ГОРОДА =====

  const cityYears = document.getElementById('cityYears');

  if (cityYears) {
    cityYears.textContent =
      (new Date().getFullYear() - 1469) + '+';
  }

  // ===== НАРОДНЫЙ КАЛЕНДАРЬ =====

  function getEasterDate(year) {
    const a = year % 4;
    const b = year % 7;
    const c = year % 19;

    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;

    const julianMonth = Math.floor(
      (d + e + 114) / 31
    );

    const julianDay =
      ((d + e + 114) % 31) + 1;

    const calendarDifference =
      Math.floor(year / 100) -
      Math.floor(year / 400) - 2;

    const utcDate = new Date(
      Date.UTC(
        year,
        julianMonth - 1,
        julianDay + calendarDifference
      )
    );

    return new Date(
      utcDate.getUTCFullYear(),
      utcDate.getUTCMonth(),
      utcDate.getUTCDate()
    );
  }

  function nearestSundayTo(year, month, day) {
    const reference = new Date(year, month, day);

    const before = new Date(
      year,
      month,
      day - reference.getDay()
    );

    const after = new Date(
      year,
      month,
      day + ((7 - reference.getDay()) % 7)
    );

    return (
      reference - before <= after - reference
        ? before
        : after
    );
  }

  function getHolidayPeriod(holiday, year) {
    if (!holiday) return null;

    switch (holiday.dateRule) {
      case 'fixed': {
        const date = new Date(
          year,
          holiday.month,
          holiday.day
        );

        return {
          start: date,
          end: date,
          type: 'date'
        };
      }

      case 'easter': {
        const date = getEasterDate(year);

        date.setDate(
          date.getDate() + (holiday.offset || 0)
        );

        return {
          start: date,
          end: date,
          type: 'date'
        };
      }

      case 'nearestSunday': {
        const date = nearestSundayTo(
          year,
          holiday.month,
          holiday.day
        );

        return {
          start: date,
          end: date,
          type: 'date'
        };
      }

      case 'month': {
        const start = new Date(
          year,
          holiday.month,
          1
        );

        const end = new Date(
          year,
          holiday.month + 1,
          0
        );

        return {
          start,
          end,
          type: 'month'
        };
      }

      default:
        return null;
    }
  }

  function pluralDays(number) {
    if (
      number % 10 === 1 &&
      number % 100 !== 11
    ) {
      return 'день';
    }

    if (
      [2, 3, 4].includes(number % 10) &&
      ![12, 13, 14].includes(number % 100)
    ) {
      return 'дня';
    }

    return 'дней';
  }

  function formatHolidayPeriod(occurrence) {
    const holiday = occurrence.holiday;
    const date = occurrence.start;

    if (occurrence.type === 'month') {
      const monthName = date.toLocaleDateString(
        'ru-RU',
        { month: 'long' }
      );

      return (
        (holiday.approx ? '≈ ' : '') +
        'в течение ' +
        monthName
      );
    }

    const formattedDate = date.toLocaleDateString(
      'ru-RU',
      {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }
    );

    return (
      (holiday.approx ? '≈ ' : '') +
      formattedDate
    );
  }

  function getCalendarOccurrences(year) {
    const occurrences = [];

    FOLK_HOLIDAYS.forEach(holiday => {
      const period = getHolidayPeriod(
        holiday,
        year
      );

      if (!period) return;

      if (
        isNaN(period.start.getTime()) ||
        isNaN(period.end.getTime())
      ) {
        return;
      }

      occurrences.push({
        holiday,
        start: period.start,
        end: period.end,
        type: period.type
      });
    });

    return occurrences.sort(
      (a, b) => a.start - b.start
    );
  }

  function dateOnlyValue(date) {
    return Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    );
  }

  function renderFolkCalendar() {
    const nameElement = document.getElementById(
      'nextHolidayName'
    );

    const dateElement = document.getElementById(
      'nextHolidayDate'
    );

    const descElement = document.getElementById(
      'nextHolidayDesc'
    );

    const countdownElement = document.getElementById(
      'nextHolidayCountdown'
    );

    const listElement = document.getElementById(
      'holidayList'
    );

    if (!listElement) return;

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const year = today.getFullYear();

    const currentYearEvents =
      getCalendarOccurrences(year);

    const nextYearEvents =
      getCalendarOccurrences(year + 1);

    const allEvents = [
      ...currentYearEvents,
      ...nextYearEvents
    ].sort((a, b) => a.start - b.start);

    const nextEvent = allEvents.find(event => {
      return event.end >= today;
    });

    if (
      nextEvent &&
      nameElement &&
      dateElement &&
      descElement &&
      countdownElement
    ) {
      nameElement.textContent =
        nextEvent.holiday.name +
        ' — ' +
        nextEvent.holiday.ru;

      dateElement.textContent =
        formatHolidayPeriod(nextEvent);

      descElement.textContent =
        nextEvent.holiday.desc;

      if (nextEvent.type === 'month') {
        const isCurrentPeriod =
          today >= nextEvent.start &&
          today <= nextEvent.end;

        countdownElement.textContent =
          isCurrentPeriod
            ? 'Сейчас ориентировочный период этого обряда'
            : 'Период указан ориентировочно';

        countdownElement.style.background =
          'rgba(185,75,61,.1)';

        countdownElement.style.color = '#9c4035';

      } else {
        const days = Math.max(
          0,
          Math.round(
            (
              dateOnlyValue(nextEvent.start) -
              dateOnlyValue(today)
            ) / 86400000
          )
        );

        if (days === 0) {
          countdownElement.textContent =
            '🎉 Сегодня — ' +
            nextEvent.holiday.name +
            '!';

          countdownElement.style.background =
            '#e7f1e9';

          countdownElement.style.color =
            '#1e665c';

        } else {
          countdownElement.textContent =
            '⏳ До события: ' +
            days +
            ' ' +
            pluralDays(days);

          countdownElement.style.background =
            'rgba(185,75,61,.1)';

          countdownElement.style.color =
            '#9c4035';
        }
      }
    }

    listElement.innerHTML = '';

    currentYearEvents.forEach(occurrence => {
      const holiday = occurrence.holiday;

      const isToday =
        occurrence.type === 'date' &&
        dateOnlyValue(occurrence.start) ===
          dateOnlyValue(today);

      const item = document.createElement('div');

      item.className =
        'holiday-item' +
        (isToday ? ' holiday-today' : '');

      const info = document.createElement('div');
      info.className = 'holiday-info';

      const title = document.createElement('h4');

      title.textContent =
        holiday.name +
        (isToday ? ' — сегодня! 🎉' : '');

      const ruName = document.createElement('p');
      ruName.className = 'ru-name';
      ruName.textContent = holiday.ru || '';

      const when = document.createElement('p');
      when.className = 'date';
      when.textContent =
        formatHolidayPeriod(occurrence);

      const desc = document.createElement('p');
      desc.className = 'desc';
      desc.textContent = holiday.desc || '';

      info.append(
        title,
        ruName,
        when,
        desc
      );

      item.appendChild(info);
      listElement.appendChild(item);
    });

    if (!currentYearEvents.length) {
      const empty = document.createElement('p');

      empty.textContent =
        'Праздники пока не добавлены.';

      listElement.appendChild(empty);
    }
  }

  // ===== ОБНОВЛЕНИЕ КАЛЕНДАРЯ =====

  try {
    renderFolkCalendar();

    function scheduleCalendarRefresh() {
      const now = new Date();

      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1
      );

      const delay = Math.max(
        1000,
        nextMidnight.getTime() -
          now.getTime() +
          1000
      );

      window.setTimeout(() => {
        try {
          renderFolkCalendar();
        } catch (error) {
          console.warn(
            'Ошибка обновления календаря:',
            error
          );
        }

        scheduleCalendarRefresh();
      }, delay);
    }

    scheduleCalendarRefresh();

  } catch (error) {
    console.error('Ошибка календаря:', error);
  }

});
