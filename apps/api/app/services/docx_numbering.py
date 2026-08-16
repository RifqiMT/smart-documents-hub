from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Dict, Iterator, List, Optional, Tuple

from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph as DocxParagraph
from docx.text.run import Run


W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def _w(tag: str) -> str:
    return f"{{{W}}}{tag}"


def _val(el) -> Optional[str]:
    if el is None:
        return None
    return el.get(_w("val"))


@dataclass
class LevelDef:
    fmt: str = "bullet"
    template: str = "•"
    start: int = 1
    left_pt: float = 18
    hanging_pt: float = 12


@dataclass
class ListMarker:
    label: str
    ilvl: int
    left_pt: float
    hanging_pt: float
    is_bullet: bool


class NumberingEngine:
    """Resolves Word numbering.xml plus style-linked numPr (List Bullet, List Number)."""

    def __init__(self, document) -> None:
        self._levels: Dict[int, Dict[int, LevelDef]] = {}
        self._counts: Dict[int, List[int]] = {}
        self._load(document)

    def marker_for(self, paragraph: DocxParagraph) -> Optional[ListMarker]:
        num_id, ilvl = resolve_num_pr(paragraph)
        if num_id is None or num_id == 0:
            return None
        levels = self._levels.get(num_id)
        if not levels:
            return ListMarker("•", ilvl, 18 + ilvl * 18, 12, True)
        level = levels.get(ilvl) or levels.get(0) or LevelDef()
        counts = self._counts.setdefault(num_id, [level.start - 1] * 9)
        if ilvl >= len(counts):
            counts.extend([0] * (ilvl - len(counts) + 1))
        is_bullet = level.fmt == "bullet" and "%" not in (level.template or "")
        if not is_bullet:
            counts[ilvl] += 1
            for deeper in range(ilvl + 1, len(counts)):
                counts[deeper] = 0
        label = _format_label(level, counts, levels) if not is_bullet else _bullet_glyph(level.template)
        left = level.left_pt if level.left_pt else 18 + ilvl * 18
        hanging = level.hanging_pt if level.hanging_pt else 12
        return ListMarker(label, ilvl, left, hanging, is_bullet)

    def _load(self, document) -> None:
        try:
            part = document.part.numbering_part
            root = part._element
        except Exception:
            return
        abstracts: Dict[str, Dict[int, LevelDef]] = {}
        for abs_el in root.findall(_w("abstractNum")):
            abs_id = abs_el.get(_w("abstractNumId"))
            abstracts[abs_id] = {}
            for lvl in abs_el.findall(_w("lvl")):
                ilvl = int(lvl.get(_w("ilvl")) or 0)
                abstracts[abs_id][ilvl] = _parse_level(lvl)
        for num_el in root.findall(_w("num")):
            try:
                num_id = int(num_el.get(_w("numId")))
            except (TypeError, ValueError):
                continue
            abs_id = _val(num_el.find(_w("abstractNumId")))
            levels = dict(abstracts.get(abs_id, {}))
            for override in num_el.findall(_w("lvlOverride")):
                try:
                    ilvl = int(override.get(_w("ilvl")) or 0)
                except (TypeError, ValueError):
                    continue
                inner = override.find(_w("lvl"))
                if inner is not None:
                    levels[ilvl] = _parse_level(inner)
                start_el = override.find(_w("startOverride"))
                if start_el is not None and ilvl in levels:
                    try:
                        levels[ilvl].start = int(_val(start_el) or levels[ilvl].start)
                    except ValueError:
                        pass
            self._levels[num_id] = levels


def _parse_level(lvl) -> LevelDef:
    fmt = _val(lvl.find(_w("numFmt"))) or "bullet"
    template = _val(lvl.find(_w("lvlText"))) or ("•" if fmt == "bullet" else "%1.")
    try:
        start = int(_val(lvl.find(_w("start"))) or 1)
    except ValueError:
        start = 1
    left_pt = 18
    hanging_pt = 12
    pPr = lvl.find(_w("pPr"))
    if pPr is not None:
        ind = pPr.find(_w("ind"))
        if ind is not None:
            left = ind.get(_w("left"))
            hanging = ind.get(_w("hanging"))
            if left:
                left_pt = max(0, int(left) / 20.0)
            if hanging:
                hanging_pt = max(0, int(hanging) / 20.0)
    return LevelDef(fmt=fmt, template=template, start=start, left_pt=left_pt, hanging_pt=hanging_pt)


def _format_label(level: LevelDef, counts: List[int], levels: Dict[int, LevelDef]) -> str:
    template = level.template or "%1."
    result = template
    for index in range(9):
        token = f"%{index + 1}"
        if token not in result:
            continue
        fmt = (levels.get(index) or level).fmt
        value = counts[index] if index < len(counts) else 0
        result = result.replace(token, _format_number(max(value, 1), fmt))
    if result == template and "%" not in template:
        return _bullet_glyph(template)
    return result.strip() or "•"


def _format_number(value: int, fmt: str) -> str:
    fmt = (fmt or "decimal").lower()
    if fmt in {"decimal", "decimalzero"}:
        return f"{value:02d}" if fmt == "decimalzero" else str(value)
    if fmt == "upperroman":
        return _roman(value)
    if fmt == "lowerroman":
        return _roman(value).lower()
    if fmt == "upperletter":
        return _letters(value)
    if fmt == "lowerletter":
        return _letters(value).lower()
    if fmt == "ordinal":
        return _ordinal(value)
    return str(value)


def _letters(value: int) -> str:
    chars = []
    n = max(1, value)
    while n > 0:
        n, rem = divmod(n - 1, 26)
        chars.append(chr(ord("A") + rem))
    return "".join(reversed(chars))


def _roman(value: int) -> str:
    pairs = [
        (1000, "M"), (900, "CM"), (500, "D"), (400, "CD"),
        (100, "C"), (90, "XC"), (50, "L"), (40, "XL"),
        (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I"),
    ]
    n = max(1, value)
    out = []
    for amount, glyph in pairs:
        while n >= amount:
            out.append(glyph)
            n -= amount
    return "".join(out)


def _ordinal(value: int) -> str:
    suffix = "th"
    if value % 100 not in {11, 12, 13}:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(value % 10, "th")
    return f"{value}{suffix}"


def _bullet_glyph(template: str) -> str:
    raw = (template or "").strip() or "•"
    mapping = {
        "\uf0b7": "•",
        "\uf0a7": "▪",
        "\uf06e": "◦",
        "\uf0d8": "•",
        "\u2022": "•",
        "\u25cf": "•",
        "\u25e6": "◦",
        "\u25aa": "▪",
        "\u25ab": "▫",
        "\u2013": "–",
        "\u2014": "—",
        "o": "◦",
        "O": "○",
        "-": "–",
        "*": "•",
    }
    if raw in mapping:
        return mapping[raw]
    if len(raw) == 1 and ord(raw) >= 0xF000:
        return "•"
    if "%" in raw:
        return "•"
    return raw[:2]


def resolve_num_pr(paragraph: DocxParagraph) -> Tuple[Optional[int], int]:
    num_id, ilvl = _num_from_ppr(getattr(paragraph._p, "pPr", None))
    if num_id is not None:
        return num_id, ilvl
    style = paragraph.style
    seen = set()
    while style is not None and id(style) not in seen:
        seen.add(id(style))
        pPr = getattr(style.element, "pPr", None)
        num_id, ilvl = _num_from_ppr(pPr)
        if num_id is not None:
            return num_id, ilvl
        style = getattr(style, "base_style", None)
    return None, 0


def _num_from_ppr(pPr) -> Tuple[Optional[int], int]:
    if pPr is None or getattr(pPr, "numPr", None) is None:
        return None, 0
    num_pr = pPr.numPr
    num_id = None
    ilvl = 0
    try:
        if num_pr.numId is not None:
            num_id = int(num_pr.numId.val)
        if num_pr.ilvl is not None:
            ilvl = int(num_pr.ilvl.val)
    except Exception:
        return num_id, ilvl
    return num_id, ilvl


def heading_level(paragraph: DocxParagraph) -> Optional[int]:
    kind, _ = toc_kind(paragraph)
    if kind:
        return None
    pPr = getattr(paragraph._p, "pPr", None)
    if pPr is not None and getattr(pPr, "outlineLvl", None) is not None:
        try:
            return int(pPr.outlineLvl.val) + 1
        except Exception:
            pass
    style = paragraph.style
    seen = set()
    while style is not None and id(style) not in seen:
        seen.add(id(style))
        sid = (style.style_id or "").lower()
        name = (style.name or "").lower()
        match = re.match(r"^heading\s*(\d)$", name) or re.match(r"^heading(\d)$", sid)
        if match:
            return int(match.group(1))
        try:
            sp = style.element.pPr
            if sp is not None and getattr(sp, "outlineLvl", None) is not None:
                return int(sp.outlineLvl.val) + 1
        except Exception:
            pass
        style = getattr(style, "base_style", None)
    return None


def toc_kind(paragraph: DocxParagraph) -> Tuple[Optional[str], int]:
    style = paragraph.style
    if style is None:
        return None, 0
    sid = (style.style_id or "").lower()
    name = (style.name or "").lower().strip()
    if sid == "tocheading" or name in {"toc heading", "table of contents"}:
        return "heading", 0
    match = re.match(r"^toc\s*(\d)$", name) or re.match(r"^toc(\d)$", sid)
    if match:
        return "entry", int(match.group(1))
    return None, 0


def iter_body_blocks(element) -> Iterator[Tuple[str, object]]:
    for child in element.iterchildren():
        tag = child.tag
        if tag == qn("w:p"):
            yield "p", child
        elif tag == qn("w:tbl"):
            yield "tbl", child
        elif tag in {qn("w:sdt"), qn("w:customXml"), qn("w:smartTag"), qn("w:ins")}:
            content = child.find(qn("w:sdtContent"))
            yield from iter_body_blocks(content if content is not None else child)


def iter_runs(paragraph: DocxParagraph):
    for child in paragraph._p:
        tag = child.tag
        if tag == qn("w:r"):
            yield Run(child, paragraph)
        elif tag == qn("w:hyperlink"):
            for node in child.findall(qn("w:r")):
                yield Run(node, paragraph)
        elif tag in {qn("w:ins"), qn("w:smartTag")}:
            for node in child.findall(".//" + qn("w:r")):
                yield Run(node, paragraph)


def run_text(run: Run) -> Tuple[str, bool]:
    """Return visible text and whether the run contains a page break."""
    parts: List[str] = []
    page_break = False
    for child in run._r:
        tag = child.tag
        if tag == qn("w:t"):
            parts.append(child.text or "")
        elif tag == qn("w:tab"):
            parts.append("\t")
        elif tag == qn("w:br"):
            if child.get(qn("w:type")) == "page":
                page_break = True
            else:
                parts.append("\n")
        elif tag == qn("w:cr"):
            parts.append("\n")
    return "".join(parts), page_break


def paragraph_plain_text(paragraph: DocxParagraph) -> str:
    return "".join(run_text(run)[0] for run in iter_runs(paragraph)).strip()
