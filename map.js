
/*
 * Интерактивная карта Чебоксар для сайта-путеводителя.
 * MapLibre GL JS 4.7.1 + OpenFreeMap / OpenStreetMap.
 * Данные берутся из window.CHEBOKSARY_DATA.places (data.js).
 * Основной script.js не заменяется.
 */
(() => {
  'use strict';

  const MAPLIBRE_VERSION = '4.7.1';
  const MAPLIBRE_CSS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css`;
  const MAPLIBRE_JS = `https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js`;
  const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

  const CATEGORY_ICONS = {
    monument: '🗿',
    museum: '🏛️',
    park: '🌳',
    church: '⛪',
    sights: '📍'
  };

  const CATEGORY_NAMES = {
    monument: 'Памятник',
    museum: 'Музей',
    park: 'Парк',
    church: 'Храм',
    sights: 'Достопримечательность'
  };

  const MAP_CSS = `
    .cheb-map-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin: 0 0 14px;
    }
    .cheb-map-toolbar label {
      color: var(--muted, #777);
      font-size: .88rem;
      font-weight: 600;
    }
    .cheb-map-toolbar select {
      min-height: 44px;
      max-width: 100%;
      padding: 9px 38px 9px 14px;
      color: var(--ink, #24352b);
      background: var(--paper, #fff);
      border: 1px solid var(--line, #d9ded5);
      border-radius: 12px;
      font: inherit;
    }
    .cheb-map-count {
      color: var(--muted, #777);
      font-size: .8rem;
    }
    .cheb-map-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 16px;
      margin: 0 0 16px;
      color: var(--muted, #777);
      font-size: .78rem;
    }
    .cheb-map-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(250px, .75fr);
      gap: 18px;
      align-items: stretch;
    }
    .cheb-map-frame {
      position: relative;
      min-width: 0;
      min-height: 520px;
      overflow: hidden;
      background: #e8e8e2;
      border: 1px solid var(--line, #d9ded5);
      border-radius: 22px;
    }
    #cheboksaryMap {
      width: 100%;
      height: 520px;
      min-height: 520px;
      background: #e8e8e2;
    }
    .cheb-map-panel {
      min-width: 0;
      padding: 20px;
      background: var(--paper, #fff);
      border: 1px solid var(--line, #d9ded5);
      border-radius: 20px;
    }
    .cheb-map-panel h3 { margin: 8px 0; }
    .cheb-map-panel-hint {
      margin: 0 0 12px;
      color: var(--muted, #777);
      font-size: .78rem;
      line-height: 1.5;
    }
    .cheb-map-list {
      display: grid;
      gap: 3px;
      max-height: 470px;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .cheb-map-place {
      display: grid;
      grid-template-columns: 28px minmax(0, 1fr) 25px;
      align-items: center;
      gap: 8px;
      width: 100%;
      min-height: 48px;
      padding: 8px 5px;
      color: var(--ink, #24352b);
      text-align: left;
      background: transparent;
      border: 0;
      border-bottom: 1px solid var(--line, #e0e3dc);
      border-radius: 8px;
      font: inherit;
      font-size: .78rem;
      font-weight: 600;
      cursor: pointer;
    }
    .cheb-map-place:hover,
    .cheb-map-place:focus-visible {
      color: var(--terracotta-dark, #a94d36);
      background: var(--olive-soft, #edf2e9);
      outline: 2px solid currentColor;
      outline-offset: 1px;
    }
    .cheb-map-place-icon {
      font-size: 1rem;
      text-align: center;
    }
    .cheb-map-place-name { min-width: 0; }
    .cheb-map-place-number {
      color: var(--muted, #777);
      font-size: .68rem;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .cheb-map-empty {
      color: var(--muted, #777);
      font-size: .85rem;
      line-height: 1.5;
    }
    .cheb-map-marker {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      padding: 0;
      border: 2px solid #fff;
      border-radius: 50%;
      color: #fff;
      font-size: 17px;
      line-height: 1;
      box-shadow: 0 3px 11px rgba(0,0,0,.32);
      cursor: pointer;
      transition: transform .15s ease;
    }
    .cheb-map-marker:hover,
    .cheb-map-marker:focus-visible {
      transform: scale(1.13);
      outline: 2px solid #20352a;
      outline-offset: 2px;
    }
    .cheb-map-marker.cat-monument { background: #a64e3d; }
    .cheb-map-marker.cat-museum { background: #765a9d; }
    .cheb-map-marker.cat-park { background: #28775b; }
    .cheb-map-marker.cat-church { background: #b98526; }
    .cheb-map-marker.cat-sights { background: #3976b9; }
    .cheb-map-popup-title {
      margin: 0 20px 6px 0;
      color: #20332a;
      font-family: Manrope, sans-serif;
      font-size: 1rem;
      font-weight: 800;
    }
    .cheb-map-popup-description {
      margin: 0 0 8px;
      color: #34443b;
      font-size: .84rem;
      line-height: 1.5;
    }
    .cheb-map-popup-meta,
    .cheb-map-popup-category {
      margin-top: 5px;
      color: #64736a;
      font-size: .76rem;
      line-height: 1.4;
    }
    .maplibregl-popup-content {
      padding: 14px 16px;
      border-radius: 14px;
      font-family: Inter, sans-serif;
      box-shadow: 0 8px 28px rgba(20,35,25,.18);
    }
    .maplibregl-popup-close-button {
      min-width: 32px;
      min-height: 32px;
      color: #34443b;
      font-size: 20px;
    }
    .maplibregl-ctrl-group button {
      min-width: 34px;
      min-height: 34px;
    }
    .maplibregl-ctrl-attrib { font-size: 10px; }

    @media (max-width: 760px) {
      .cheb-map-layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .cheb-map-frame,
      #cheboksaryMap {
        min-height: 390px;
        height: 390px;
      }
      .cheb-map-panel { padding: 17px; }
      .cheb-map-list { max-height: 330px; }
    }
    @media (max-width: 420px) {
      .cheb-map-frame,
      #cheboksaryMap {
        min-height: 350px;
        height: 350px;
      }
      .cheb-map-toolbar { align-items: stretch; }
      .cheb-map-toolbar select { width: 100%; }
    }
  `;

  function addStyles() {
    if (!document.getElementById('cheboksary-map-styles')) {
      const style = document.createElement('style');
      style.id = 'cheboksary-map-styles';
      style.textContent = MAP_CSS;
      document.head.appendChild(style);
    }

    if (!document.querySelector('link[data-cheboksary-maplibre]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = MAPLIBRE_CSS;
      link.dataset.cheboksaryMaplibre = 'true';
      document.head.appendChild(link);
    }
  }

  function loadMapLibre() {
    if (window.maplibregl && window.maplibregl.Map) {
      return Promise.resolve(window.maplibregl);
    }

    return new Promise((resolve, reject) => {
      const existing = document.querySelector(
        'script[data-cheboksary-maplibre]'
      );

      if (existing) {
        existing.addEventListener('load', () => {
          if (window.maplibregl) resolve(window.maplibregl);
          else reject(new Error('MapLibre загрузился без объекта maplibregl.'));
        }, { once: true });

        existing.addEventListener('error', () => {
          reject(new Error('Не удалось загрузить MapLibre.'));
        }, { once: true });

        return;
      }

      const script = document.createElement('script');
      script.src = MAPLIBRE_JS;
      script.async = true;
      script.dataset.cheboksaryMaplibre = 'true';

      script.onload = () => {
        if (window.maplibregl && window.maplibregl.Map) {
          resolve(window.maplibregl);
        } else {
          reject(new Error('MapLibre загрузился без объекта maplibregl.'));
        }
      };

      script.onerror = () => {
        reject(new Error('Не удалось загрузить MapLibre GL JS.'));
      };

      document.head.appendChild(script);
    });
  }

  function waitForSiteData(maxAttempts = 100) {
    return new Promise((resolve, reject) => {
      let attempts = 0;

      const check = () => {
        const data = window.CHEBOKSARY_DATA;

        if (data && Array.isArray(data.places)) {
          resolve(data);
          return;
        }

        attempts += 1;

        if (attempts >= maxAttempts) {
          reject(new Error('Не удалось дождаться данных из data.js.'));
          return;
        }

        window.setTimeout(check, 100);
      };

      check();
    });
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;

    if (text !== undefined && text !== null) {
      element.textContent = String(text);
    }

    return element;
  }

  function buildMapLayout(mapSection) {
    const oldLayout = mapSection.querySelector('.map-layout');

    if (!oldLayout) {
      throw new Error(
        'В index.html не найден блок .map-layout в секции #map.'
      );
    }

    const toolbar = createElement('div', 'cheb-map-toolbar');
    const label = createElement('label', '', 'Показать места:');
    label.htmlFor = 'chebMapDayFilter';

    const select = createElement('select');
    select.id = 'chebMapDayFilter';
    select.setAttribute(
      'aria-label',
      'Фильтр мест по дням маршрута'
    );

    const options = [
      ['all', 'Все места'],
      ['1', 'День 1 — Знакомство с городом'],
      ['2', 'День 2 — История и музеи'],
      ['3', 'День 3 — Волга и набережная'],
      ['4', 'День 4 — Природа и парки'],
      ['5', 'День 5 — Культура и искусство'],
      ['6', 'День 6 — Гастрономия и отдых'],
      ['7', 'День 7 — Заволжье и природа']
    ];

    options.forEach(([value, text]) => {
      const option = createElement('option', '', text);
      option.value = value;
      select.appendChild(option);
    });

    const count = createElement(
      'span',
      'cheb-map-count',
      'Загружаем точки…'
    );
    count.id = 'chebMapCount';

    toolbar.append(label, select, count);

    const legend = createElement('div', 'cheb-map-legend');
    legend.setAttribute('aria-label', 'Обозначения категорий');

    [
      '🗿 Памятники',
      '🏛️ Музеи',
      '🌳 Парки',
      '⛪ Храмы',
      '📍 Другие места'
    ].forEach(text => {
      legend.appendChild(createElement('span', '', text));
    });

    const layout = createElement('div', 'cheb-map-layout');
    const frame = createElement('div', 'cheb-map-frame');

    const mapContainer = createElement('div');
    mapContainer.id = 'cheboksaryMap';
    mapContainer.setAttribute('role', 'application');
    mapContainer.setAttribute(
      'aria-label',
      'Интерактивная карта достопримечательностей Чебоксар'
    );

    frame.appendChild(mapContainer);

    const panel = createElement('aside', 'cheb-map-panel');
    panel.appendChild(
      createElement('span', 'card-kicker', 'ТОЧКИ НА КАРТЕ')
    );
    panel.appendChild(
      createElement('h3', '', 'Популярные места')
    );
    panel.appendChild(
      createElement(
        'p',
        'cheb-map-panel-hint',
        'Выбери место в списке — карта приблизится к нему.'
      )
    );

    const list = createElement('div', 'cheb-map-list');
    list.id = 'chebMapPlaceList';
    panel.appendChild(list);

    layout.append(frame, panel);
    oldLayout.replaceWith(toolbar, legend, layout);

    return { mapContainer, select, count, list };
  }

  function startMap(data, maplibregl) {
    const mapSection = document.getElementById('map');

    if (!mapSection) {
      throw new Error('В index.html не найдена секция #map.');
    }

    if (mapSection.dataset.maplibreReady === 'true') return;

    const places = data.places.filter(place =>
      place &&
      place.name &&
      Number.isFinite(Number(place.lat)) &&
      Number.isFinite(Number(place.lng))
    );

    const ui = buildMapLayout(mapSection);
    mapSection.dataset.maplibreReady = 'true';

    if (!places.length) {
      ui.count.textContent = 'Нет точек с координатами';
      ui.list.appendChild(
        createElement(
          'p',
          'cheb-map-empty',
          'В data.js пока нет мест с корректными координатами.'
        )
      );
      return;
    }

    let map;
    let mapReady = false;
    let markers = [];

    const markerById = new Map();

    function clearMarkers() {
      markers.forEach(marker => marker.remove());
      markers = [];
      markerById.clear();
    }

    function renderMarkers() {
      if (!mapReady || !map) return;

      clearMarkers();
      ui.list.replaceChildren();

      const day = ui.select.value;

      const visiblePlaces = places.filter(place =>
        day === 'all' || String(place.day) === day
      );

      ui.count.textContent =
        `Показано: ${visiblePlaces.length} из ${places.length}`;

      if (!visiblePlaces.length) {
        ui.list.appendChild(
          createElement(
            'p',
            'cheb-map-empty',
            'Для этого дня пока нет отмеченных мест.'
          )
        );
        return;
      }

      const bounds = new maplibregl.LngLatBounds();

      visiblePlaces.forEach((place, index) => {
        const category = place.category || 'sights';
        const icon = CATEGORY_ICONS[category] || '📍';
        const placeId = String(place.id || `${place.name}-${index}`);
        const coordinates = [
          Number(place.lng),
          Number(place.lat)
        ];

        const markerElement = createElement(
          'button',
          `cheb-map-marker cat-${category}`,
          icon
        );

        markerElement.type = 'button';
        markerElement.title = place.name;
        markerElement.setAttribute(
          'aria-label',
          `Открыть место: ${place.name}`
        );

        const popupContent = document.createElement('div');

        popupContent.appendChild(
          createElement(
            'div',
            'cheb-map-popup-title',
            place.name
          )
        );

        if (place.description) {
          popupContent.appendChild(
            createElement(
              'p',
              'cheb-map-popup-description',
              place.description
            )
          );
        }

        if (place.address) {
          popupContent.appendChild(
            createElement(
              'div',
              'cheb-map-popup-meta',
              place.address
            )
          );
        }

        popupContent.appendChild(
          createElement(
            'div',
            'cheb-map-popup-category',
            `${icon} ${CATEGORY_NAMES[category] || 'Место'} · День ${place.day || '—'}`
          )
        );

        const popup = new maplibregl.Popup({
          offset: 22,
          maxWidth: '300px'
        }).setDOMContent(popupContent);

        const marker = new maplibregl.Marker({
          element: markerElement
        })
          .setLngLat(coordinates)
          .setPopup(popup)
          .addTo(map);

        markerElement.addEventListener('click', () => {
          map.flyTo({
            center: coordinates,
            zoom: 15,
            duration: 500
          });
        });

        markers.push(marker);
        markerById.set(placeId, marker);
        bounds.extend(coordinates);

        const listButton = createElement(
          'button',
          'cheb-map-place'
        );

        listButton.type = 'button';

        listButton.appendChild(
          createElement('span', 'cheb-map-place-icon', icon)
        );

        listButton.appendChild(
          createElement('span', 'cheb-map-place-name', place.name)
        );

        listButton.appendChild(
          createElement(
            'span',
            'cheb-map-place-number',
            String(index + 1).padStart(2, '0')
          )
        );

        listButton.addEventListener('click', () => {
          map.flyTo({
            center: coordinates,
            zoom: 15,
            duration: 500
          });

          const selectedMarker = markerById.get(placeId);

          if (selectedMarker) {
            const selectedPopup = selectedMarker.getPopup();

            if (!selectedPopup.isOpen()) {
              selectedMarker.togglePopup();
            }
          }
        });

        ui.list.appendChild(listButton);
      });

      if (visiblePlaces.length === 1) {
        const place = visiblePlaces[0];

        map.flyTo({
          center: [
            Number(place.lng),
            Number(place.lat)
          ],
          zoom: 14.5,
          duration: 450
        });
      } else {
        map.fitBounds(bounds, {
          padding: {
            top: 55,
            bottom: 55,
            left: 45,
            right: 45
          },
          maxZoom: 14,
          duration: 450
        });
      }
    }

    map = new maplibregl.Map({
      container: ui.mapContainer,
      style: MAP_STYLE,
      center: [47.247, 56.147],
      zoom: 12.5,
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
          '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">© OpenFreeMap</a> · ' +
          '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>'
      }),
      'bottom-right'
    );

    map.on('load', () => {
      mapReady = true;
      map.resize();
      renderMarkers();
    });

    map.on('error', event => {
      console.warn(
        'Ошибка карты или загрузки картографических данных:',
        event.error || event
      );
    });

    ui.select.addEventListener('change', renderMarkers);

    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(() => {
        if (map) map.resize();
      });

      resizeObserver.observe(ui.mapContainer);
    } else {
      window.addEventListener(
        'resize',
        () => map && map.resize(),
        { passive: true }
      );
    }
  }

  async function init() {
    try {
      addStyles();

      const data = await waitForSiteData();
      const maplibregl = await loadMapLibre();

      startMap(data, maplibregl);
    } catch (error) {
      console.error(
        'Не удалось восстановить карту Чебоксар:',
        error
      );

      const mapSection = document.getElementById('map');

      if (mapSection) {
        const message = createElement(
          'p',
          'cheb-map-empty',
          'Не удалось загрузить интерактивную карту. Проверь подключение к интернету и наличие data.js.'
        );

        const layout = mapSection.querySelector('.map-layout');

        if (layout) {
          layout.replaceWith(message);
        } else {
          mapSection.appendChild(message);
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      init,
      { once: true }
    );
  } else {
    init();
  }
})();
