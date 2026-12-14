"""Write demo/sources/quotes.xlsx and the normalised quotes.txt beside it."""

from sys import path
import zipfile
from datetime import datetime, timedelta
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent / "sources"

# id, client, request, days until measured, days until sent, complete, discount, approved, channel
RAW = [
    ("Q-1041", "Hotel Mira", "2026-01-06", 2, 6, "no", "0", "", "paper"),
    ("Q-1042", "Cafe Largo", "2026-01-09", 1, 4, "no", "5", "owner", "whatsapp photo"),
    ("Q-1043", "Flat 4B", "2026-01-13", 0, 1, "yes", "0", "", "paper"),
    ("Q-1044", "School hall", "2026-01-15", 2, 6, "no", "10", "owner", "paper"),
    ("Q-1045", "Rua Nova", "2026-01-20", 2, 6, "no", "3", "owner", "whatsapp photo"),
    ("Q-1046", "Clinic wait", "2026-01-22", 1, 1, "yes", "0", "", "paper"),
    ("Q-1047", "Loft east", "2026-01-27", 2, 6, "no", "5", "owner", "whatsapp photo"),
    ("Q-1048", "Bakery counter", "2026-02-02", 2, 4, "yes", "0", "", "paper"),
    ("Q-1049", "Library desk", "2026-02-05", 1, 5, "no", "8", "owner", "paper"),
    ("Q-1050", "House 18", "2026-02-10", 2, 6, "no", "0", "", "whatsapp photo"),
    ("Q-1051", "Shop front", "2026-02-16", 1, 3, "yes", "5", "owner", "paper"),
    ("Q-1052", "Attic room", "2026-02-18", 2, 5, "yes", "0", "", "whatsapp photo"),
]

HEADER = [
    "quote_id",
    "client",
    "request_date",
    "measured_date",
    "sent_date",
    "days_to_quote",
    "measurements_complete",
    "discount_pct",
    "discount_approved_by",
    "channel_for_measurements",
]


def rows():
    out = [HEADER]
    for quote_id, client, request, measured_in, days, complete, discount, approved, channel in RAW:
        start = datetime.strptime(request, "%Y-%m-%d")
        out.append(
            [
                quote_id,
                client,
                request,
                (start + timedelta(days=measured_in)).strftime("%Y-%m-%d"),
                (start + timedelta(days=days)).strftime("%Y-%m-%d"),
                str(days),
                complete,
                discount,
                approved,
                channel,
            ]
        )
    return out


def column(index: int) -> str:
    name = ""
    n = index
    while n:
        n, rem = divmod(n - 1, 26)
        name = chr(65 + rem) + name
    return name


def sheet_xml(table: list[list[str]]) -> str:
    body = []
    for r, row in enumerate(table, start=1):
        cells = []
        for c, value in enumerate(row, start=1):
            ref = f"{column(c)}{r}"
            cells.append(
                f'<c r="{ref}" t="inlineStr"><is><t>{escape(value)}</t></is></c>'
            )
        body.append(f'<row r="{r}">{"".join(cells)}</row>')
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f"<sheetData>{''.join(body)}</sheetData></worksheet>"
    )


def write_xlsx(path: Path, table: list[list[str]]) -> None:
    files = {
        "[Content_Types].xml": """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>""",
        "_rels/.rels": """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>""",
        "xl/workbook.xml": """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="Quotes" sheetId="1" r:id="rId1"/></sheets>
</workbook>""",
        "xl/_rels/workbook.xml.rels": """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>""",
        "xl/worksheets/sheet1.xml": sheet_xml(table),
    }
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name, content in files.items():
            zf.writestr(name, content)



def main() -> None:
    table = rows()
    data = table[1:]
    days = [int(row[5]) for row in data]
    incomplete = sum(row[6] == "no" for row in data)
    discounted = [row for row in data if row[7] not in ("", "0")]
    fast = sum(d <= 1 for d in days)
    assert len(data) == 12
    assert incomplete == 7
    assert fast == 2
    assert all(row[8] == "owner" for row in discounted)
    assert any(row[7] == "3" for row in discounted)
    assert any(row[7] == "5" for row in discounted)
    assert 3.5 <= (sum(days) / len(days)) <= 4.5
    lines = [f"R{i}: " + " | ".join(row) for i, row in enumerate(table, start=1)]
    (ROOT / "quotes.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    write_xlsx(ROOT / "quotes.xlsx", table)
    print(f"rows={len(data)} avg_days={sum(days)/len(days):.2f} incomplete={incomplete} fast={fast}")


if __name__ == "__main__":
    main()
