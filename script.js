
'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // ===== ПРОВЕРКА ДАННЫХ =====
  const SITE_DATA = window.CHEBOKSARY_DATA;

  if (!SITE_DATA) {
    console.error('Не загружен data.js');
    return;
  }

  const PLACES = SITE_DATA.places || [];
  const FOLK_HOLIDAYS = SITE_DATA.folkHolidays || [];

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
  const navLinks = Array.from(
    document.querySelectorAll('nav a[href^="#"]')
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
      const target = document.querySelector(
        link.getAttribute('href')
      );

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

    if (themeToggle) {
      themeToggle.textContent = '☀️';
    }
  } else if (themeToggle) {
    themeToggle.textContent = '🌙';
  }

  if (themeToggle) {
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

  function stripForSpeech(text) {
    return String(text)
      .replace(/\([^)]*\)/g, '')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pickRussianVoice() {
    if (!speechSupported) return null;

    const voices = window.speechSynthesis.getVoices();

    const russianVoices = voices.filter(voice =>
      voice.lang &&
      voice.lang.toLowerCase().startsWith('ru')
    );

    if (!russianVoices.length) return null;

    return (
      russianVoices.find(v => /google/i.test(v.name)) ||
      russianVoices.find(v =>
        /milena|elena|alyona|alena|yuri|aleksander|alexander|katya|tatyana/i.test(v.name)
      ) ||
      russianVoices.find(v => v.localService) ||
      russianVoices[0]
    );
  }

  function setAudioState(text) {
    if (audioStateText) {
      audioStateText.textContent = text;
    }
  }

  function setAudioButtons() {
    if (
      !audioDaySelect ||
      !audioPlayBtn ||
      !audioPauseBtn ||
      !audioResumeBtn ||
      !audioStopBtn
    ) return;

    const dayChosen = audioDaySelect.value !== '';

    audioPlayBtn.disabled =
      !speechSupported || !dayChosen || isPlaying;

    audioPauseBtn.disabled =
      !speechSupported || !isPlaying || isPaused;

    audioResumeBtn.disabled =
      !speechSupported || !isPaused;

    audioStopBtn.disabled =
      !speechSupported || (!isPlaying && !isPaused);
  }

  function getDayCard(dayNumber) {
    return document.getElementById('day-' + dayNumber);
  }

  function buildDaySpeech(dayNumber) {
    const card = getDayCard(dayNumber);

    if (!card) return null;

    const titleEl = card.querySelector('h3');

    if (!titleEl) return null;

    const title = stripForSpeech(
      titleEl.textContent.replace(/📅/g, '').trim()
    );

    const items = Array.from(card.querySelectorAll('li'))
      .map(li => stripForSpeech(li.textContent.trim()))
      .filter(Boolean);

    if (!items.length) return null;

    return {
      title,
      sentences: [title + '.'].concat(
        items.map(item => item + '.')
      )
    };
  }

  function speakChunk(session) {
    if (!speechSupported) return;

    const synth = window.speechSynthesis;

    if (!session || audioSession !== session) return;

    if (session.index >= session.sentences.length) {
      audioSession = null;
      isPlaying = false;
      isPaused = false;

      setAudioButtons();
      setAudioState('Озвучка завершена');
      return;
    }

    const voice = pickRussianVoice();

    if (!voice) {
      audioSession = null;
      isPlaying = false;
      isPaused = false;

      setAudioButtons();
      setAudioState('Русский голос недоступен');
      return;
    }

    const text = session.sentences[session.index].slice(
      session.charIndex
    );

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = 'ru-RU';
    utterance.voice = voice;
    utterance.rate = audioRateSelect
      ? parseFloat(audioRateSelect.value) || 0.95
      : 0.95;

    utterance.onboundary = event => {
      if (typeof event.charIndex === 'number') {
        session.charIndex = event.charIndex;
      }
    };

    utterance.onend = () => {
      if (audioSession !== session || session.paused) return;

      session.index += 1;
      session.charIndex = 0;

      speakChunk(session);
    };

    utterance.onerror = () => {
      if (audioSession !== session || session.paused) return;

      audioSession = null;
      isPlaying = false;
      isPaused = false;

      setAudioButtons();
      setAudioState('Ошибка воспроизведения речи');
    };

    synth.speak(utterance);
  }

  if (audioDaySelect) {
    audioDaySelect.addEventListener('change', () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }

      audioSession = null;
      isPlaying = false;
      isPaused = false;

      const day = audioDaySelect.value;

      if (day) {
        const speech = buildDaySpeech(Number(day));

        if (audioDayName) {
          audioDayName.textContent = speech
            ? speech.title
            : 'День ' + day;
        }
      } else if (audioDayName) {
        audioDayName.textContent = 'День не выбран';
      }

      setAudioState('Готово к воспроизведению');
      setAudioButtons();
    });
  }

  if (audioRateSelect) {
    audioRateSelect.addEventListener('change', () => {
      if (isPlaying && audioSession && !isPaused) {
        window.speechSynthesis.cancel();

        window.setTimeout(() => {
          if (audioSession && !audioSession.paused) {
            speakChunk(audioSession);
          }
        }, 60);
      }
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
        setAudioState('Не удалось прочитать текст карточки');
        return;
      }

      if (!pickRussianVoice()) {
        setAudioState('Русский голос недоступен');
        return;
      }

      window.speechSynthesis.cancel();

      audioSession = {
        title: speech.title,
        sentences: speech.sentences,
        index: 0,
        charIndex: 0,
        paused: false
      };

      isPlaying = true;
      isPaused = false;

      setAudioButtons();
      setAudioState('Озвучивается: ' + speech.title);

      window.setTimeout(() => {
        if (audioSession && !audioSession.paused) {
          speakChunk(audioSession);
        }
      }, 60);
    });
  }

  if (audioPauseBtn) {
    audioPauseBtn.addEventListener('click', () => {
      if (
        !speechSupported ||
        !isPlaying ||
        isPaused ||
        !audioSession
      ) return;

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
        !isPaused ||
        !audioSession
      ) return;

      isPaused = false;
      audioSession.paused = false;

      setAudioButtons();
      setAudioState('Озвучивается: ' + audioSession.title);

      window.setTimeout(() => {
        if (audioSession && !audioSession.paused) {
          speakChunk(audioSession);
        }
      }, 60);
    });
  }

  if (audioStopBtn) {
    audioStopBtn.addEventListener('click', () => {
      if (!speechSupported) return;

      window.speechSynthesis.cancel();

      audioSession = null;
      isPlaying = false;
      isPaused = false;

      setAudioButtons();
      setAudioState('Воспроизведение остановлено');
    });
  }

  if (!speechSupported) {
    setAudioState('Этот браузер не поддерживает Web Speech API');
  }

  setAudioButtons();

  // ===== КАРТА =====
  const mapElement = document.getElementById('placesMap');

  if (mapElement && window.maplibregl) {
    const map = new maplibregl.Map({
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

    let markers = [];

    function clearMarkers() {
      markers.forEach(marker => marker.remove());
      markers = [];
    }

    function renderMapMarkers() {
      clearMarkers();

      const filter = document.getElementById('mapDayFilter');

      if (!filter) return;

      const day = filter.value;

      const visible = PLACES.filter(place =>
        day === 'all' || String(place.day) === day
      );

      const bounds = new maplibregl.LngLatBounds();

      visible.forEach(place => {
        const el = document.createElement('div');

        el.className = 'map-marker cat-' + place.category;
        el.textContent =
          CATEGORY_ICONS[place.category] || '📍';
        el.title = place.name;

        const popupContent = document.createElement('div');

        const title = document.createElement('div');
        title.className = 'map-popup-title';
        title.textContent = place.name;

        const description = document.createElement('div');
        description.textContent = place.description;

        const meta = document.createElement('div');
        meta.className = 'map-popup-meta';
        meta.textContent =
          place.address + ' · День ' + place.day;

        popupContent.append(title, description, meta);

        const popup = new maplibregl.Popup({
          offset: 36
        }).setDOMContent(popupContent);

        const marker = new maplibregl.Marker({
          element: el
        })
          .setLngLat([place.lng, place.lat])
          .setPopup(popup)
          .addTo(map);

        markers.push(marker);

        bounds.extend([place.lng, place.lat]);
      });

      if (visible.length) {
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

    const mapDayFilter = document.getElementById('mapDayFilter');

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

        const mapSection = document.getElementById('places-map');

        if (mapSection) {
          mapSection.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        }
      });
    });

    map.on('load', renderMapMarkers);

    window.setTimeout(() => {
      map.resize();
    }, 250);

  } else if (mapElement) {
    mapElement.textContent = 'Не удалось загрузить карту.';
  }

  // ===== ФИЛЬТР ГАЛЕРЕИ =====
  const filterBtns = document.querySelectorAll(
    '.filters button'
  );

  const galleryItems = document.querySelectorAll(
    '.gallery-item'
  );

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(button => {
        button.classList.remove('active');
      });

      btn.classList.add('active');

      const filter = btn.dataset.filter;

      galleryItems.forEach(item => {
        item.style.display =
          filter === 'all' || item.dataset.cat === filter
            ? 'flex'
            : 'none';
      });
    });
  });

  // ===== МОДАЛЬНОЕ ОКНО ГАЛЕРЕИ =====
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalBig = document.getElementById('modalBig');
  const modalClose = document.getElementById('modalClose');

  const canOpenModal = !!(
    modal &&
    modalTitle &&
    modalDesc &&
    modalBig &&
    modalClose
  );

  let lastGalleryItem = null;

  if (canOpenModal) {
    function openGalleryModal(item) {
      lastGalleryItem = item;

      modalTitle.textContent = item.dataset.title || '';
      modalDesc.textContent = item.dataset.desc || '';

      const photoClass = Array.from(item.classList).find(
        name => /^g\d+$/.test(name)
      );

      modalBig.className = 'big ' + (photoClass || '');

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
    document.documentElement.classList.add('js-animations');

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

  // ===== ЛЕТ ГОРОДУ =====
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

    const diff =
      Math.floor(year / 100) -
      Math.floor(year / 400) - 2;

    const utc = new Date(
      Date.UTC(
        year,
        julianMonth - 1,
        julianDay + diff
      )
    );

    return new Date(
      utc.getUTCFullYear(),
      utc.getUTCMonth(),
      utc.getUTCDate()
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

    return (reference - before) <= (after - reference)
      ? before
      : after;
  }

  function getHolidayDate(holiday, year) {
    if (!holiday) return null;

    switch (holiday.dateRule) {
      case 'fixed':
        return new Date(
          year,
          holiday.month,
          holiday.day
        );

      case 'easter': {
        const date = getEasterDate(year);
        date.setDate(
          date.getDate() + (holiday.offset || 0)
        );
        return date;
      }

      case 'nearestSunday':
        return nearestSundayTo(
          year,
          holiday.month,
          holiday.day
        );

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

  function renderFolkCalendar() {
    const nameEl = document.getElementById(
      'nextHolidayName'
    );

    const dateEl = document.getElementById(
      'nextHolidayDate'
    );

    const descEl = document.getElementById(
      'nextHolidayDesc'
    );

    const countdownEl = document.getElementById(
      'nextHolidayCountdown'
    );

    const listEl = document.getElementById(
      'holidayList'
    );

    if (!listEl) return;

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const year = today.getFullYear();

    const dateOptions = {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    };

    const events = [];

    [year, year + 1].forEach(currentYear => {
      FOLK_HOLIDAYS.forEach(holiday => {
        const date = getHolidayDate(
          holiday,
          currentYear
        );

        if (date && !isNaN(date.getTime())) {
          events.push({
            holiday,
            date
          });
        }
      });
    });

    events.sort((a, b) => a.date - b.date);

    const next = events.find(event => {
      return event.date >= today;
    });

    if (
      next &&
      nameEl &&
      dateEl &&
      descEl &&
      countdownEl
    ) {
      nameEl.textContent =
        next.holiday.name +
        ' — ' +
        next.holiday.ru;

      dateEl.textContent =
        next.date.toLocaleDateString(
          'ru-RU',
          dateOptions
        );

      descEl.textContent =
        next.holiday.desc;

      const days = Math.round(
        (next.date - today) / 86400000
      );

      if (days === 0) {
        countdownEl.textContent =
          '🎉 Сегодня — ' +
          next.holiday.name +
          '!';

        countdownEl.style.background = '#e7f1e9';
        countdownEl.style.color = '#1e665c';

      } else {
        countdownEl.textContent =
          '⏳ До праздника: ' +
          days +
          ' ' +
          pluralDays(days);

        countdownEl.style.background =
          'rgba(185,75,61,.1)';

        countdownEl.style.color = '#9c4035';
      }
    }

    listEl.innerHTML = '';

    FOLK_HOLIDAYS.forEach(holiday => {
      const date = getHolidayDate(
        holiday,
        year
      );

      const isToday = !!(
        date &&
        date.getTime() === today.getTime()
      );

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
      ruName.textContent = holiday.ru;

      const when = document.createElement('p');
      when.className = 'date';

      when.textContent = date
        ? (holiday.approx ? '≈ ' : '') +
          date.toLocaleDateString(
            'ru-RU',
            dateOptions
          )
        : 'дата не фиксирована';

      const desc = document.createElement('p');
      desc.className = 'desc';
      desc.textContent = holiday.desc;

      info.append(
        title,
        ruName,
        when,
        desc
      );

      item.appendChild(info);
      listEl.appendChild(item);
    });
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
        nextMidnight - now + 1000
      );

      window.setTimeout(() => {
        try {
          renderFolkCalendar();
        } catch (error) {
          console.warn('Календарь:', error);
        }

        scheduleCalendarRefresh();
      }, delay);
    }

    scheduleCalendarRefresh();

  } catch (error) {
    console.warn('Ошибка календаря:', error);
  }

});

