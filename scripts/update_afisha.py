
import json
import re
import sys
import time
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from bs4 import BeautifulSoup


BASE_URL = "https://visitvolga.ru/afisha/"
OUTPUT_FILE = Path("afisha.json")
MOSCOW_TZ = ZoneInfo("Europe/Moscow")
MAX_PAGES = 50
REQUEST_DELAY = 0.5
TIMEOUT = 30

MONTHS = {
    "января": 1,
    "февраля": 2,
    "марта": 3,
    "апреля": 4,
    "мая": 5,
    "июня": 6,
    "июля": 7,
    "августа": 8,
    "сентября": 9,
    "октября": 10,
    "ноября": 11,
    "декабря": 12,
}

DATE_PATTERN = re.compile(
    r"(?<!\d)(\d{1,2})"
    r"(?:\s*и\s*(\d{1,2}))?"
    r"\s+(января|февраля|марта|апреля|мая|июня|июля|"
    r"августа|сентября|октября|ноября|декабря)\b",
    re.IGNORECASE,
)

TIME_PATTERN = re.compile(r"(?<!\d)(\d{1,2})[.:](\d{2})(?!\d)")


def fetch_page(url):
    request = Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (compatible; CheboksaryAfishaBot/1.0; "
                "+https://mgenya269.github.io/cheboksary/)"
            )
        },
    )

    with urlopen(request, timeout=TIMEOUT) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}: {url}")
        return response.read()


def clean_text(element):
    if not element:
        return ""
    return " ".join(element.get_text(" ", strip=True).split())


def get_page_links(soup, current_url):
    links = set()

    for anchor in soup.select("a[href]"):
        href = anchor.get("href", "").strip()
        if not href or "PAGEN_1" not in href:
            continue

        absolute_url = urljoin(current_url, href)
        parsed = urlparse(absolute_url)

        if parsed.scheme not in ("http", "https"):
            continue
        if parsed.netloc.lower() != urlparse(BASE_URL).netloc.lower():
            continue

        links.add(absolute_url)

    return links


def choose_year(day, month, today):
    """Выбирает ближайший разумный год для даты без указанного года."""
    candidate_year = today.year

    try:
        candidate = date(candidate_year, month, day)
    except ValueError:
        return None

    if candidate < today - timedelta(days=30):
        candidate_year += 1
    elif candidate > today + timedelta(days=335):
        candidate_year -= 1

    try:
        return date(candidate_year, month, day)
    except ValueError:
        return None


def parse_event_date(date_text, today):
    text = date_text.lower().replace("ё", "е")
    match = DATE_PATTERN.search(text)

    if not match:
        return None, None

    first_day = int(match.group(1))
    second_day = match.group(2)
    month_name = match.group(3).lower()
    month = MONTHS[month_name]

    start_date = choose_year(first_day, month, today)
    if not start_date:
        return None, None

    end_date = start_date

    if second_day:
        try:
            end_date = date(start_date.year, month, int(second_day))
        except ValueError:
            return None, None

        # Например, диапазон 30 и 2 числа может перейти на следующий месяц.
        if end_date < start_date:
            if month == 12:
                end_date = date(start_date.year + 1, 1, int(second_day))
            else:
                end_date = date(start_date.year, month + 1, int(second_day))

    return start_date, end_date


def parse_time(date_text):
    text = date_text.lower()

    range_match = re.search(
        r"с\s*(\d{1,2})[.:](\d{2})\s*до\s*"
        r"(\d{1,2})[.:](\d{2})",
        text,
    )

    if range_match:
        h1, m1, h2, m2 = map(int, range_match.groups())
        return f"{h1:02d}:{m1:02d}–{h2:02d}:{m2:02d}"

    times = []
    for hour, minute in TIME_PATTERN.findall(text):
        normalized = f"{int(hour):02d}:{minute}"
        if normalized not in times:
            times.append(normalized)

    return ", ".join(times)


def is_recurring_or_permanent(date_text):
    text = date_text.lower()

    markers = (
        "каждое воскресенье",
        "каждую субботу",
        "постоянная экспозиция",
        "виртуальная выставка",
    )

    return any(marker in text for marker in markers)


def normalize_key(value):
    value = unicodedata.normalize("NFKC", value or "")
    return " ".join(value.lower().split())


def parse_card(card, today):
    title = clean_text(card.select_one(".card-afisha__title"))
    date_text = clean_text(card.select_one(".card-afisha__date"))
    place = clean_text(card.select_one(".card-afisha__place"))
    price = clean_text(card.select_one(".card-afisha__price"))

    if not title or not date_text:
        return None, "incomplete"

    if is_recurring_or_permanent(date_text):
        return None, "recurring"

    start_date, end_date = parse_event_date(date_text, today)

    if not start_date or not end_date:
        return None, "unparsed_date"

    if end_date < today:
        return None, "past"

    event = {
        "date": start_date.isoformat(),
        "title": title,
        "desc": "",
        "place": place,
        "time": parse_time(date_text),
        "price": price,
        "type": "Событие",
    }

    if end_date != start_date:
        event["end"] = end_date.isoformat()

    return event, None


def main():
    today = datetime.now(MOSCOW_TZ).date()

    queue = [BASE_URL]
    visited = set()
    events_by_key = {}

    skipped = {
        "recurring": 0,
        "past": 0,
        "incomplete": 0,
        "unparsed_date": 0,
    }

    while queue and len(visited) < MAX_PAGES:
        url = queue.pop(0)

        if url in visited:
            continue

        visited.add(url)
        print(f"Загружаю страницу {len(visited)}: {url}")

        try:
            html = fetch_page(url)
        except Exception as error:
            print(f"ОШИБКА загрузки {url}: {error}", file=sys.stderr)
            raise

        soup = BeautifulSoup(html, "html.parser")
        cards = soup.select(".card-afisha-shell")

        print(f"  Найдено карточек: {len(cards)}")

        for card in cards:
            event, reason = parse_card(card, today)

            if reason:
                skipped[reason] += 1
                continue

            key = (
                normalize_key(event["title"]),
                event["date"],
                normalize_key(event["place"]),
            )

            events_by_key[key] = event

        for link in get_page_links(soup, url):
            if link not in visited and link not in queue:
                queue.append(link)

        if queue:
            time.sleep(REQUEST_DELAY)

    if not visited:
        raise RuntimeError("Не удалось загрузить ни одной страницы.")

    if not events_by_key:
        raise RuntimeError(
            "Не найдено ни одного актуального события. "
            "Существующий afisha.json не будет изменён."
        )

    events = sorted(
        events_by_key.values(),
        key=lambda item: (item["date"], item["title"].lower()),
    )

    output = json.dumps(
        events,
        ensure_ascii=False,
        indent=2,
    ) + "\n"

    temp_file = OUTPUT_FILE.with_suffix(".json.tmp")
    temp_file.write_text(output, encoding="utf-8")
    temp_file.replace(OUTPUT_FILE)

    print("\nОбновление завершено.")
    print(f"Обработано страниц: {len(visited)}")
    print(f"Событий в JSON: {len(events)}")
    print(f"Пропущено повторяющихся/постоянных: {skipped['recurring']}")
    print(f"Пропущено прошедших: {skipped['past']}")
    print(f"Пропущено без даты или названия: {skipped['incomplete']}")
    print(f"Не удалось распознать дату: {skipped['unparsed_date']}")
    print(f"Файл записан: {OUTPUT_FILE}")

    print("\nПервые события:")
    for event in events[:5]:
        print(
            f"- {event['date']} | {event['title']} | "
            f"{event['time']} | {event['place']}"
        )


if __name__ == "__main__":
    main()
