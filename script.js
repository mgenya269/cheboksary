'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const SITE_DATA = window.CHEBOKSARY_DATA;

  if (!SITE_DATA) {
    console.error('Не загружен data.js');
    return;
  }

  const PLACES = Array.isArray(SITE_DATA.places) ? SITE_DATA.places : [];
  const FOLK_HOLIDAYS = Array.isArray(SITE_DATA.folkHolidays) ? SITE_DATA.folkHolidays : [];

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
  const navLinks = document.querySelectorAll('nav a[href^="#"]');

  if (menuToggle && navMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = navMenu.classList.toggle('show');
      menuToggle.setAttribute('aria-label', isOpen ? 'Закрыть меню' : 'Открыть меню');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  navLinks.forEach(link => {
    link.addEventListener('click', event => {
      const href = link.getAttribute('href');
      const target = href ? document.querySelector(href) : null;
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      navLinks.forEach(item => item.classList.remove('active'));
      link.classList.add('active');
      if (navMenu) navMenu.classList.remove('show');
    });
  });

  // ===== ТЁМНАЯ ТЕМА =====
  const themeToggle = document.getElementById('themeToggle');
  let savedTheme = null;
  try { savedTheme = localStorage.getItem('theme'); } catch (e) {}

  if (savedTheme === 'dark') document.body.classList.add('dark-theme');

  if (themeToggle) {
    themeToggle.textContent = document.body.classList.contains('dark-theme') ? '☀️' : '🌙';
    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('dark-theme');
      const isDark = document.body.classList.contains('dark-theme');
      themeToggle.textContent = isDark ? '☀️' : '🌙';
      try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) {}
    });
  }

  // ===== ДОСТУПНОСТЬ =====
  const accessibilityToggle = document.getElementById('accessibilityToggle');
  const accessibilityPanel = document.getElementById('accessibilityPanel');
  const accessibilityClose = document.getElementById('accessibilityClose');
  const accessibilityReset = document.getElementById('accessibilityReset');
  const accessibilityApply = document.getElementById('accessibilityApply');

  const accessibilityControls = {
    master: document.getElementById('accessibilityMaster'),
    largeText: document.getElementById('accessibilityLargeText'),
    contrast: document.getElementById('accessibilityContrast'),
    controls: document.getElementById('accessibilityControls'),
    motion: document.getElementById('accessibilityMotion')
  };

  const accessibilityClassNames = {
    largeText: 'accessibility-large-text',
    contrast: 'accessibility-high-contrast',
    controls: 'accessibility-large-controls',
    motion: 'accessibility-reduced-motion'
  };

  const accessibilityStorageKey = 'accessibilitySettings';
  const defaultAccessibilitySettings = { largeText: false, contrast: false, controls: false, motion: false };
  let draftAccessibilitySettings = { ...defaultAccessibilitySettings };

  function getAccessibilitySettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(accessibilityStorageKey) || '{}');
      return {
        largeText: Boolean(saved.largeText),
        contrast: Boolean(saved.contrast),
        controls: Boolean(saved.controls),
        motion: Boolean(saved.motion)
      };
    } catch (e) { return { ...defaultAccessibilitySettings }; }
  }

  function saveAccessibilitySettings(settings) {
    try { localStorage.setItem(accessibilityStorageKey, JSON.stringify(settings)); } catch (e) {}
  }

  function applyAccessibilitySettings(settings) {
    Object.keys(accessibilityClassNames).forEach(key => {
      document.documentElement.classList.toggle(accessibilityClassNames[key], Boolean(settings[key]));
    });
  }

  function updateAccessibilityCheckboxes(settings) {
    Object.keys(accessibilityClassNames).forEach(key => {
      if (accessibilityControls[key]) accessibilityControls[key].checked = Boolean(settings[key]);
    });
    const allEnabled = Object.keys(accessibilityClassNames).every(key => Boolean(settings[key]));
    const anyEnabled = Object.keys(accessibilityClassNames).some(key => Boolean(settings[key]));
    if (accessibilityControls.master) {
      accessibilityControls.master.checked = allEnabled;
      accessibilityControls.master.indeterminate = anyEnabled && !allEnabled;
    }
  }

  function readAccessibilitySettings() {
    return {
      largeText: accessibilityControls.largeText ? accessibilityControls.largeText.checked : false,
      contrast: accessibilityControls.contrast ? accessibilityControls.contrast.checked : false,
      controls: accessibilityControls.controls ? accessibilityControls.controls.checked : false,
      motion: accessibilityControls.motion ? accessibilityControls.motion.checked : false
    };
  }

  function updateDraftSettings() {
    draftAccessibilitySettings = readAccessibilitySettings();
    updateAccessibilityCheckboxes(draftAccessibilitySettings);
    if (accessibilityApply) {
      accessibilityApply.textContent = 'Применить';
      accessibilityApply.classList.remove('applied');
    }
  }

  function loadAccessibilitySettings() {
    const savedSettings = getAccessibilitySettings();
    draftAccessibilitySettings = { ...savedSettings };
    updateAccessibilityCheckboxes(savedSettings);
    applyAccessibilitySettings(savedSettings);
  }

  function closeAccessibilityPanel() {
    if (!accessibilityPanel) return;
    accessibilityPanel.hidden = true;
    if (accessibilityToggle) {
      accessibilityToggle.setAttribute('aria-expanded', 'false');
      accessibilityToggle.focus();
    }
  }

  if (accessibilityToggle && accessibilityPanel) {
    loadAccessibilitySettings();
    accessibilityToggle.addEventListener('click', () => {
      const willOpen = accessibilityPanel.hidden;
      accessibilityPanel.hidden = !willOpen;
      accessibilityToggle.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        draftAccessibilitySettings = getAccessibilitySettings();
        updateAccessibilityCheckboxes(draftAccessibilitySettings);
        if (accessibilityClose) accessibilityClose.focus();
      }
    });

    Object.keys(accessibilityClassNames).forEach(key => {
      const control = accessibilityControls[key];
      if (control) control.addEventListener('change', updateDraftSettings);
    });

    if (accessibilityControls.master) {
      accessibilityControls.master.addEventListener('change', () => {
        const enabled = accessibilityControls.master.checked;
        draftAccessibilitySettings = { largeText: enabled, contrast: enabled, controls: enabled, motion: enabled };
        updateAccessibilityCheckboxes(draftAccessibilitySettings);
        if (accessibilityApply) {
          accessibilityApply.textContent = 'Применить';
          accessibilityApply.classList.remove('applied');
        }
      });
    }

    if (accessibilityApply) {
      accessibilityApply.addEventListener('click', () => {
        draftAccessibilitySettings = readAccessibilitySettings();
        applyAccessibilitySettings(draftAccessibilitySettings);
        saveAccessibilitySettings(draftAccessibilitySettings);
        accessibilityApply.textContent = 'Применено ✓';
        accessibilityApply.classList.add('applied');
      });
    }

    if (accessibilityReset) {
      accessibilityReset.addEventListener('click', () => {
        draftAccessibilitySettings = { ...defaultAccessibilitySettings };
        updateAccessibilityCheckboxes(draftAccessibilitySettings);
        if (accessibilityApply) {
          accessibilityApply.textContent = 'Применить';
          accessibilityApply.classList.remove('applied');
        }
      });
    }

    if (accessibilityClose) accessibilityClose.addEventListener('click', closeAccessibilityPanel);

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !accessibilityPanel.hidden) closeAccessibilityPanel();
    });

    document.addEventListener('click', event => {
      if (!accessibilityPanel.hidden && !accessibilityPanel.contains(event.target) && !accessibilityToggle.contains(event.target)) {
        accessibilityPanel.hidden = true;
        accessibilityToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ===== КАРТА =====
  const mapElement = document.getElementById('placesMap');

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

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.addControl(new maplibregl.AttributionControl({
        compact: true,
        customAttribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">© OpenFreeMap</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'
      }), 'bottom-right');

      function clearMarkers() {
        markers.forEach(marker => marker.remove());
        markers = [];
      }

      function renderMapMarkers() {
        if (!mapReady) return;
        clearMarkers();

        const visiblePlaces = PLACES.filter(place => {
          return Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng));
        });

        if (!visiblePlaces.length) return;

        const bounds = new maplibregl.LngLatBounds();

        visiblePlaces.forEach(place => {
          const markerElement = document.createElement('div');
          markerElement.className = 'map-marker cat-' + (place.category || 'sights');
          markerElement.textContent = CATEGORY_ICONS[place.category] || '📍';
          markerElement.title = place.name;

          const popupContent = document.createElement('div');
          const title = document.createElement('div');
          title.className = 'map-popup-title';
          title.textContent = place.name;

          const description = document.createElement('div');
          description.textContent = place.description || '';

          const meta = document.createElement('div');
          meta.className = 'map-popup-meta';
          meta.textContent = place.address || '';

          popupContent.append(title, description, meta);

          const popup = new maplibregl.Popup({ offset: 36, maxWidth: '280px' }).setDOMContent(popupContent);
          const coordinates = [Number(place.lng), Number(place.lat)];

          const marker = new maplibregl.Marker({ element: markerElement })
            .setLngLat(coordinates)
            .setPopup(popup)
            .addTo(map);

          markers.push(marker);
          bounds.extend(coordinates);
        });

        if (visiblePlaces.length === 1) {
          const place = visiblePlaces[0];
          map.flyTo({ center: [Number(place.lng), Number(place.lat)], zoom: 14.5, duration: 500 });
        } else {
          map.fitBounds(bounds, { padding: { top: 60, bottom: 60, left: 40, right: 40 }, maxZoom: 14, duration: 500 });
        }
      }

      map.on('load', () => { mapReady = true; map.resize(); renderMapMarkers(); });
      map.on('error', event => { console.warn('Ошибка карты:', event.error || event); });

      if ('ResizeObserver' in window) {
        const resizeObserver = new ResizeObserver(() => { if (map) map.resize(); });
        resizeObserver.observe(mapElement);
      }
    } catch (error) {
      console.error('Не удалось создать карту:', error);
      mapElement.textContent = 'Не удалось загрузить карту.';
    }
  } else if (mapElement) {
    mapElement.textContent = 'Библиотека карты не загрузилась.';
  }

  // ===== ГАЛЕРЕЯ =====
  const filterButtons = document.querySelectorAll('.filters button');
  const galleryItems = document.querySelectorAll('.gallery-item');

  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      filterButtons.forEach(item => item.classList.remove('active'));
      button.classList.add('active');
      const filter = button.dataset.filter;
      galleryItems.forEach(item => {
        const visible = filter === 'all' || item.dataset.cat === filter;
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

  if (modal && modalTitle && modalDesc && modalBig && modalClose) {
    function openGalleryModal(item) {
      lastGalleryItem = item;
      modalTitle.textContent = item.dataset.title || '';
      modalDesc.textContent = item.dataset.desc || '';
      const photoClass = Array.from(item.classList).find(name => /^g\d+$/.test(name));
      modalBig.className = 'big ' + (photoClass || '');
      modal.classList.add('open');
      modalClose.focus();
    }

    function closeGalleryModal() {
      modal.classList.remove('open');
      if (lastGalleryItem) lastGalleryItem.focus();
    }

    galleryItems.forEach(item => {
      item.addEventListener('click', () => openGalleryModal(item));
      item.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openGalleryModal(item);
        }
      });
    });

    modalClose.addEventListener('click', closeGalleryModal);
    modal.addEventListener('click', event => { if (event.target === modal) closeGalleryModal(); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && modal.classList.contains('open')) closeGalleryModal();
    });
  }

  // ===== АНИМАЦИИ =====
  const fadeElements = document.querySelectorAll('.fade-in');
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('js-animations');
    const fadeObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          fadeObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    fadeElements.forEach(element => fadeObserver.observe(element));
  } else {
    fadeElements.forEach(element => element.classList.add('visible'));
  }

  // ===== КНОПКА НАВЕРХ =====
  const toTopBtn = document.getElementById('toTop');
  if (toTopBtn) {
    function updateToTopButton() { toTopBtn.classList.toggle('visible', window.scrollY > 400); }
    window.addEventListener('scroll', updateToTopButton, { passive: true });
    updateToTopButton();
    toTopBtn.addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // ===== ВОЗРАСТ ГОРОДА =====
  const cityYears = document.getElementById('cityYears');
  if (cityYears) cityYears.textContent = (new Date().getFullYear() - 1469) + '+';

  // ===== АФИША =====
  const afishaGrid = document.getElementById('afishaGrid');
  const AFISHA = Array.isArray(SITE_DATA.afisha) ? SITE_DATA.afisha : [];

  if (afishaGrid) {
    afishaGrid.innerHTML = '';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const twoWeeksLater = new Date(today);
    twoWeeksLater.setDate(today.getDate() + 14);

    const upcoming = AFISHA
      .filter(event => {
        const eventDate = new Date(event.date);
        eventDate.setHours(0, 0, 0, 0);
        return eventDate >= today && eventDate <= twoWeeksLater;
      })
      .sort((a, b) => {
        const dateCompare = new Date(a.date) - new Date(b.date);
        if (dateCompare !== 0) return dateCompare;
        return (a.time || '').localeCompare(b.time || '');
      });

    if (!upcoming.length) {
      afishaGrid.innerHTML = '<p>На ближайшие две недели событий пока нет.</p>';
    } else {
      upcoming.forEach(event => {
        const date = new Date(event.date);
        const dateStr = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
        const card = document.createElement('div');
        card.className = 'afisha-card';
        card.innerHTML = `
          <div class="afisha-date">${dateStr} · ${event.time}</div>
          <h4>${event.title}</h4>
          <div class="afisha-place">📍 ${event.place}</div>
          <p>${event.desc}</p>
          <span class="afisha-type">${event.type}</span>
        `;
        afishaGrid.appendChild(card);
      });
    }
  }

  // ===== ИСТОРИЯ =====
  const timeline = document.getElementById('timeline');
  const HISTORY = Array.isArray(SITE_DATA.history) ? SITE_DATA.history : [];
  if (timeline) {
    timeline.innerHTML = '';
    HISTORY.forEach(item => {
      const el = document.createElement('div');
      el.className = 'timeline-item';
      el.innerHTML = `
        <div class="timeline-year">${item.year}</div>
        <div class="timeline-content"><h4>${item.event}</h4><p>${item.desc}</p></div>
      `;
      timeline.appendChild(el);
    });
  }

  // ===== ЧЕК-ЛИСТ =====
  const checklistList = document.getElementById('checklistList');
  const checklistProgressFill = document.getElementById('checklistProgressFill');
  const checklistStatus = document.getElementById('checklistStatus');
  const checklistAchievement = document.getElementById('checklistAchievement');
  const CHECKLIST = Array.isArray(SITE_DATA.checklist) ? SITE_DATA.checklist : [];
  const CHECKLIST_KEY = 'cheboksary_checklist';

  let checklistDone = [];
  try { checklistDone = JSON.parse(localStorage.getItem(CHECKLIST_KEY) || '[]'); } catch (e) { checklistDone = []; }

  function renderChecklist() {
    if (!checklistList) return;
    checklistList.innerHTML = '';
    checklistDone = checklistDone.filter(id => CHECKLIST.some(item => item.id === id));

    CHECKLIST.forEach(item => {
      const checked = checklistDone.includes(item.id);
      const label = document.createElement('label');
      label.className = 'checklist-item' + (checked ? ' checked' : '');
      label.innerHTML = `
        <input type="checkbox" data-id="${item.id}" ${checked ? 'checked' : ''}>
        <span>${item.text}</span>
      `;
      checklistList.appendChild(label);
    });

    const total = CHECKLIST.length;
    const done = checklistDone.length;
    const percent = total ? Math.round((done / total) * 100) : 0;
    if (checklistProgressFill) checklistProgressFill.style.width = percent + '%';
    if (checklistStatus) checklistStatus.textContent = `${done} из ${total} выполнено (${percent}%)`;
    if (checklistAchievement) {
      if (done === total && total > 0) checklistAchievement.textContent = '🏆 Ты прошёл весь маршрут!';
      else if (done >= 5) checklistAchievement.textContent = '🎉 Отлично! Осталось совсем немного!';
      else if (done >= 3) checklistAchievement.textContent = '👍 Хорошее начало!';
      else checklistAchievement.textContent = '💡 Отмечай пункты — и в конце получишь достижение.';
    }
  }

  if (checklistList) {
    checklistList.addEventListener('change', event => {
      const checkbox = event.target.closest('input[type="checkbox"]');
      if (!checkbox) return;
      const id = checkbox.dataset.id;
      if (checkbox.checked) { if (!checklistDone.includes(id)) checklistDone.push(id); }
      else { checklistDone = checklistDone.filter(item => item !== id); }
      try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklistDone)); } catch (e) {}
      renderChecklist();
    });
    renderChecklist();
  }

  // ===== ГОРОД В ДЕТАЛЯХ =====
  const detailsGrid = document.getElementById('detailsGrid');
  const DETAILS = Array.isArray(SITE_DATA.details) ? SITE_DATA.details : [];
  if (detailsGrid) {
    detailsGrid.innerHTML = '';
    DETAILS.forEach(item => {
      const card = document.createElement('div');
      card.className = 'detail-card';
      card.innerHTML = `<h4>${item.title}</h4><p>${item.text}</p>`;
      detailsGrid.appendChild(card);
    });
  }

  // ===== МОЙ ПЛАН НА ДЕНЬ =====
  const planGrid = document.getElementById('planGrid');
  const planStatus = document.getElementById('planStatus');
  const planHistoryList = document.getElementById('planHistoryList');
  const savePlanBtn = document.getElementById('savePlanBtn');
  const editPlanBtn = document.getElementById('editPlanBtn');
  const planDateEl = document.getElementById('planDate');
  const savedPlanSummary = document.getElementById('savedPlanSummary');

  const PLAN_STORAGE_KEY = 'cheboksary_daily_plans_v3';

  let savedPlans = {};
  try { savedPlans = JSON.parse(localStorage.getItem(PLAN_STORAGE_KEY) || '{}'); } catch (e) { savedPlans = {}; }

  const todayStr = new Date().toISOString().split('T')[0];

  let currentDayPlan = savedPlans[todayStr] ? [...savedPlans[todayStr]] : [];
  let isEditing = currentDayPlan.length === 0;

  const ALL_PLACES = PLACES.map((place, index) => ({
    ...place,
    id: place.id || 'place-' + index
  }));

  const visitedPlaceIds = new Set();
  Object.keys(savedPlans).forEach(dateKey => {
    if (dateKey !== todayStr) {
      savedPlans[dateKey].forEach(id => visitedPlaceIds.add(id));
    }
  });

  function savePlanToStorage() {
    try { localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(savedPlans)); } catch (e) {}
  }

  function renderPlan() {
    if (!planGrid) return;

    const now = new Date();
    const dateStr = now.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    if (planDateEl) planDateEl.textContent = dateStr;

    planGrid.innerHTML = '';

    ALL_PLACES.forEach(place => {
      const isSelected = currentDayPlan.includes(place.id);
      const isVisited = visitedPlaceIds.has(place.id);
      const isDisabled = isVisited || (!isEditing && !isSelected);

      const card = document.createElement('div');
      card.className = 'plan-card' + (isSelected ? ' selected' : '') + (isDisabled ? ' disabled' : '');
      card.dataset.id = place.id;

      card.innerHTML = `
        <div class="plan-card-cat cat-${place.category || 'sights'}">${CATEGORY_ICONS[place.category] || '📍'}</div>
        <h4>${place.name}</h4>
        <p>${place.address || ''}</p>
        ${isVisited ? '<div class="plan-card-visited">✅ Уже посещено</div>' : ''}
      `;

      if (!isDisabled) {
        card.addEventListener('click', () => {
          if (!isEditing) return;
          if (currentDayPlan.includes(place.id)) {
            currentDayPlan = currentDayPlan.filter(id => id !== place.id);
          } else {
            currentDayPlan.push(place.id);
          }
          renderPlan();
        });
      }

      planGrid.appendChild(card);
    });

    if (savePlanBtn && editPlanBtn) {
      if (isEditing) {
        savePlanBtn.style.display = 'inline-block';
        editPlanBtn.style.display = 'none';
        savePlanBtn.disabled = currentDayPlan.length === 0;
      } else {
        savePlanBtn.style.display = 'none';
        editPlanBtn.style.display = 'inline-block';
      }
    }

    if (planStatus) {
      if (!isEditing && currentDayPlan.length > 0) {
        planStatus.innerHTML = `✅ <strong>План на сегодня сохранён!</strong> Выбрано мест: ${currentDayPlan.length}.`;
        planStatus.style.display = 'block';
        planStatus.style.background = 'rgba(40,124,112,.1)';
        planStatus.style.color = 'var(--accent)';
      } else {
        planStatus.style.display = 'none';
      }
    }

    // === ВЫВОД СПИСКА СОХРАНЁННЫХ МЕСТ ПОД ДАТОЙ ===
    if (savedPlanSummary) {
      if (!isEditing && currentDayPlan.length > 0) {
        let html = '<h4>Выбранные места на сегодня:</h4><ul>';
        currentDayPlan.forEach((id, index) => {
          const place = ALL_PLACES.find(p => p.id === id);
          if (place) {
            html += `<li><strong>${index + 1}.</strong> ${place.name} <span style="font-size:0.85em;color:var(--gray)">(${place.address || ''})</span></li>`;
          }
        });
        html += '</ul>';
        savedPlanSummary.innerHTML = html;
        savedPlanSummary.style.display = 'block';
      } else {
        savedPlanSummary.style.display = 'none';
      }
    }
  }

  function renderPlanHistory() {
    if (!planHistoryList) return;
    planHistoryList.innerHTML = '';

    const pastDates = Object.keys(savedPlans)
      .filter(dateKey => dateKey !== todayStr)
      .sort((a, b) => new Date(a) - new Date(b));

    if (pastDates.length === 0) {
      planHistoryList.innerHTML = '<p>Пока нет пройденных дней.</p>';
      return;
    }

    pastDates.forEach((dateKey, index) => {
      const placeIds = savedPlans[dateKey];
      const dateObj = new Date(dateKey);
      const dateFormatted = dateObj.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

      const block = document.createElement('div');
      block.className = 'plan-history-block';

      const title = document.createElement('h4');
      title.textContent = `День ${index + 1}`;
      title.style.marginBottom = '4px';

      const dateEl = document.createElement('div');
      dateEl.textContent = dateFormatted;
      dateEl.style.fontSize = '0.85rem';
      dateEl.style.color = 'var(--gray)';
      dateEl.style.marginBottom = '12px';

      const list = document.createElement('ul');
      placeIds.forEach(id => {
        const place = ALL_PLACES.find(p => p.id === id);
        if (place) {
          const li = document.createElement('li');
          li.textContent = place.name;
          list.appendChild(li);
        }
      });

      block.append(title, dateEl, list);
      planHistoryList.appendChild(block);
    });
  }

  if (savePlanBtn) {
    savePlanBtn.addEventListener('click', () => {
      if (currentDayPlan.length === 0) return;
      savedPlans[todayStr] = [...currentDayPlan];
      savePlanToStorage();
      isEditing = false;
      renderPlan();
      renderPlanHistory();
    });
  }

  if (editPlanBtn) {
    editPlanBtn.addEventListener('click', () => {
      isEditing = true;
      renderPlan();
    });
  }

  renderPlan();
  renderPlanHistory();

  // ===== ПОГОДА =====
  async function getWeather() {
    const weatherText = document.getElementById('weather-text');
    if (!weatherText) return;

    try {
      const res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=56.146&longitude=47.251&current=temperature_2m,weather_code&timezone=Europe%2FMoscow');
      const data = await res.json();
      const current = data.current;
      if (!current) throw new Error('Нет данных');

      const temp = Math.round(current.temperature_2m);
      const code = current.weather_code;
      const weatherMap = {
        0: ['☀️', 'Ясно'], 1: ['🌤️', 'Преимущественно ясно'],
        2: ['⛅', 'Переменная облачность'], 3: ['☁️', 'Пасмурно'],
        45: ['🌫️', 'Туман'], 48: ['🌫️', 'Изморозь'],
        51: ['🌦️', 'Лёгкая морось'], 53: ['🌦️', 'Морось'],
        55: ['🌧️', 'Сильная морось'], 56: ['🌧️', 'Ледяная морось'],
        57: ['🌧️', 'Сильная ледяная морось'],
        61: ['🌦️', 'Небольшой дождь'], 63: ['🌧️', 'Дождь'],
        65: ['🌧️', 'Сильный дождь'], 66: ['🌧️', 'Ледяной дождь'],
        67: ['🌧️', 'Сильный ледяной дождь'],
        71: ['🌨️', 'Небольшой снег'], 73: ['🌨️', 'Снег'],
        75: ['❄️', 'Сильный снег'], 77: ['🌨️', 'Снежные зёрна'],
        80: ['🌦️', 'Ливень'], 81: ['🌧️', 'Сильный ливень'],
        82: ['⛈️', 'Очень сильный ливень'],
        85: ['🌨️', 'Снегопад'], 86: ['❄️', 'Сильный снегопад'],
        95: ['⛈️', 'Гроза'], 96: ['⛈️', 'Гроза с градом'],
        99: ['⛈️', 'Сильная гроза с градом']
      };

      const [icon, desc] = weatherMap[code] || ['🌡️', 'Погода'];
      weatherText.textContent = `${icon} Сейчас в Чебоксарах: ${temp > 0 ? '+' : ''}${temp}°C, ${desc}`;
    } catch (error) {
      weatherText.textContent = 'Погода временно недоступна';
    }
  }

  getWeather();
  setInterval(getWeather, 30 * 60 * 1000);

  // ===== НАРОДНЫЙ КАЛЕНДАРЬ =====
  function getEasterDate(year) {
    const a = year % 4;
    const b = year % 7;
    const c = year % 19;
    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;
    const julianMonth = Math.floor((d + e + 114) / 31);
    const julianDay = ((d + e + 114) % 31) + 1;
    const calendarDifference = Math.floor(year / 100) - Math.floor(year / 400) - 2;
    const utcDate = new Date(Date.UTC(year, julianMonth - 1, julianDay + calendarDifference));
    return new Date(utcDate.getUTCFullYear(), utcDate.getUTCMonth(), utcDate.getUTCDate());
  }

  function nearestSundayTo(year, month, day) {
    const reference = new Date(year, month, day);
    const before = new Date(year, month, day - reference.getDay());
    const after = new Date(year, month, day + ((7 - reference.getDay()) % 7));
    return reference - before <= after - reference ? before : after;
  }

  function getHolidayPeriod(holiday, year) {
    if (!holiday) return null;

    switch (holiday.dateRule) {
      case 'fixed': {
        const date = new Date(year, holiday.month, holiday.day);
        return { start: date, end: date, type: 'date' };
      }
      case 'easter': {
        const date = getEasterDate(year);
        date.setDate(date.getDate() + (holiday.offset || 0));
        return { start: date, end: date, type: 'date' };
      }
      case 'nearestSunday': {
        const date = nearestSundayTo(year, holiday.month, holiday.day);
        return { start: date, end: date, type: 'date' };
      }
      case 'month': {
        const start = new Date(year, holiday.month, 1);
        const end = new Date(year, holiday.month + 1, 0);
        return { start, end, type: 'month' };
      }
      default:
        return null;
    }
  }

  function pluralDays(number) {
    if (number % 10 === 1 && number % 100 !== 11) return 'день';
    if ([2, 3, 4].includes(number % 10) && ![12, 13, 14].includes(number % 100)) return 'дня';
    return 'дней';
  }

  function formatHolidayPeriod(occurrence) {
    const holiday = occurrence.holiday;
    const date = occurrence.start;

    if (occurrence.type === 'month') {
      const monthName = date.toLocaleDateString('ru-RU', { month: 'long' });
      return (holiday.approx ? '≈ ' : '') + 'в течение ' + monthName;
    }

    const formattedDate = date.toLocaleDateString('ru-RU', {
      day: 'numeric', month: 'long', year: 'numeric'
    });

    return (holiday.approx ? '≈ ' : '') + formattedDate;
  }

  function getCalendarOccurrences(year) {
    const occurrences = [];
    FOLK_HOLIDAYS.forEach(holiday => {
      const period = getHolidayPeriod(holiday, year);
      if (!period) return;
      if (isNaN(period.start.getTime()) || isNaN(period.end.getTime())) return;
      occurrences.push({ holiday, start: period.start, end: period.end, type: period.type });
    });
    return occurrences.sort((a, b) => a.start - b.start);
  }

  function dateOnlyValue(date) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function renderFolkCalendar() {
    const nameElement = document.getElementById('nextHolidayName');
    const dateElement = document.getElementById('nextHolidayDate');
    const descElement = document.getElementById('nextHolidayDesc');
    const countdownElement = document.getElementById('nextHolidayCountdown');
    const listElement = document.getElementById('holidayList');

    if (!listElement) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const year = today.getFullYear();

    const currentYearEvents = getCalendarOccurrences(year);
    const nextYearEvents = getCalendarOccurrences(year + 1);
    const allEvents = [...currentYearEvents, ...nextYearEvents].sort((a, b) => a.start - b.start);
    const nextEvent = allEvents.find(event => event.end >= today);

    if (nextEvent && nameElement && dateElement && descElement && countdownElement) {
      nameElement.textContent = nextEvent.holiday.name + ' — ' + nextEvent.holiday.ru;
      dateElement.textContent = formatHolidayPeriod(nextEvent);
      descElement.textContent = nextEvent.holiday.desc;

      if (nextEvent.type === 'month') {
        const isCurrentPeriod = today >= nextEvent.start && today <= nextEvent.end;
        countdownElement.textContent = isCurrentPeriod
          ? 'Сейчас ориентировочный период этого обряда'
          : 'Период указан ориентировочно';
        countdownElement.style.background = 'rgba(185,75,61,.1)';
        countdownElement.style.color = '#9c4035';
      } else {
        const days = Math.max(0, Math.round(
          (dateOnlyValue(nextEvent.start) - dateOnlyValue(today)) / 86400000
        ));

        if (days === 0) {
          countdownElement.textContent = '🎉 Сегодня — ' + nextEvent.holiday.name + '!';
          countdownElement.style.background = '#e7f1e9';
          countdownElement.style.color = '#1e665c';
        } else {
          countdownElement.textContent = '⏳ До события: ' + days + ' ' + pluralDays(days);
          countdownElement.style.background = 'rgba(185,75,61,.1)';
          countdownElement.style.color = '#9c4035';
        }
      }
    }

    listElement.innerHTML = '';

    currentYearEvents.forEach(occurrence => {
      const holiday = occurrence.holiday;
      const isToday = occurrence.type === 'date' &&
        dateOnlyValue(occurrence.start) === dateOnlyValue(today);

      const item = document.createElement('div');
      item.className = 'holiday-item' + (isToday ? ' holiday-today' : '');

      const info = document.createElement('div');
      info.className = 'holiday-info';

      const title = document.createElement('h4');
      title.textContent = holiday.name + (isToday ? ' — сегодня! 🎉' : '');

      const ruName = document.createElement('p');
      ruName.className = 'ru-name';
      ruName.textContent = holiday.ru || '';

      const when = document.createElement('p');
      when.className = 'date';
      when.textContent = formatHolidayPeriod(occurrence);

      const desc = document.createElement('p');
      desc.className = 'desc';
      desc.textContent = holiday.desc || '';

      info.append(title, ruName, when, desc);
      item.appendChild(info);
      listElement.appendChild(item);
    });

    if (!currentYearEvents.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Праздники пока не добавлены.';
      listElement.appendChild(empty);
    }
  }

  try {
    renderFolkCalendar();

    function scheduleCalendarRefresh() {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const delay = Math.max(1000, nextMidnight.getTime() - now.getTime() + 1000);

      window.setTimeout(() => {
        try {
          renderFolkCalendar();
        } catch (error) {
          console.warn('Ошибка обновления календаря:', error);
        }
        scheduleCalendarRefresh();
      }, delay);
    }

    scheduleCalendarRefresh();
  } catch (error) {
    console.error('Ошибка календаря:', error);
  }
});
