"""Read-only adapters for public job boards. No authenticated requests."""
import json
import re
from html import unescape

from scrapling.fetchers import Fetcher


def _get(url):
    page = Fetcher.get(url, timeout=13, retries=1)
    if page.status != 200:
        raise ValueError(f"HTTP {page.status}")
    return page


def _plain(value):
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", value or "")).split())


def _workana_rows(html):
    data = re.search(r""":results-initials=(['"])(.*?)\1""", html, re.S)
    if not data:
        raise ValueError("Workana 列表数据缺失")
    for item in json.loads(unescape(data[2]))["results"]:
        slug = item.get("slug", "")
        if not re.fullmatch(r"[\w-]+", slug) or item.get("isInvite"):
            continue
        if not item.get("showCta") or not item.get("description"):
            continue
        count = re.fullmatch(r"Bids?:\s*(\d+)", item.get("totalBids") or "", re.I)
        full_title = re.search(r'<span[^>]*\btitle="([^"]+)"', item["title"])
        verified = item.get("hasVerifiedPaymentMethod")
        note = {True: "支付方式已验证，托管待核实", False: "支付方式未验证"}.get(verified, "支付方式待核实")
        yield dict(url="https://www.workana.com/job/" + slug,
                   title=_plain(full_title[1] if full_title else item["title"])[:145],
                   brief=f"[{note}] " + _plain(item["description"])[:3950],
                   when=item.get("postedDate") or "", bids=int(count[1]) if count else None,
                   budget=_plain(item.get("budget")) or "待核实")


def workana():
    rows = {}
    from collect import errors
    for query in ("", "?language=pt", "?language=es", "?language=pt&page=2",
                  "?language=es&page=2", "?skills=microsoft-excel", "?skills=video-editing"):
        try:
            page = _get("https://www.workana.com/jobs" + query)
            for row in _workana_rows(page.body.decode("utf-8")):
                rows[row["url"]] = row
        except Exception as exc:
            errors.append(["Workana"+query,str(exc)[:120]])
    if not rows:
        raise ValueError("Workana 未能获取有效列表")
    return list(rows.values())


def _kwork_rows(html):
    marker = re.search(r'"wantsListData"\s*:\s*', html)
    if not marker:
        raise ValueError("Kwork 列表数据缺失")
    data, _ = json.JSONDecoder().raw_decode(html, marker.end())
    for item in data["pagination"]["data"]:
        if item.get("status") != "active" or not item.get("isWantActive") or item.get("isWantArchive"):
            continue
        if not str(item.get("id")).isdigit() or not item.get("description"):
            continue
        price = item.get("priceLimit")
        budget = "RUB " + str(price).removesuffix(".00") if price else "待核实"
        count = str(item.get("kwork_count", ""))
        hints = [item.get("altStatusHint", {}).get("title"), item.get("date_expire")]
        note = " | ".join(str(x) for x in hints if x)
        yield dict(url=f"https://kwork.ru/projects/{item['id']}/view",
                   title=_plain(item["name"])[:145], brief=f"[{note}] " + _plain(item["description"])[:3900],
                   when=item.get("date_active") or item.get("date_create") or "",
                   bids=int(count) if count.isdecimal() else None, budget=budget)


def kwork():
    page = _get("https://kwork.ru/projects")
    return list(_kwork_rows(page.body.decode("utf-8")))


def _ua_rows(page):
    def text(node):
        return " ".join(node.get_all_text(separator=" ", strip=True).split())

    for item in page.css("li.j-order"):
        links = item.css("header a[href]")
        if not links:
            continue
        url = links[0].attrib["href"]
        if not re.fullmatch(r"https://freelance\.ua/orders/\d+-[\w-]+\.html", url):
            continue
        labels = item.css(".l-item-features li")
        price = item.css(".l-price")
        count = re.search(r"\b(\d+)\s+пропозиці[їяй]\b", " ".join(map(text, labels)), re.I)
        gates = [el.attrib["tooltip"] for el in item.css(".l-item-features [tooltip]")]
        yield dict(url=url, title=text(links[0])[:145], brief=" ".join(gates + [text(item)])[:4000],
                   when=text(labels[0]) if labels else "", bids=int(count[1]) if count else None,
                   budget=text(price[0]) if price else "待核实")


def freelance_ua():
    return list(_ua_rows(_get("https://freelance.ua/orders/")))


CUSTOM = {"Workana": workana, "Kwork": kwork, "Freelance.ua": freelance_ua}
