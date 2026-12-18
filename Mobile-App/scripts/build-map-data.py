#!/usr/bin/env python3
"""Sinh src/data/plans.js cho app thử giao diện (dữ liệu mock, không gọi backend).

Đọc mặt bằng SVG thật (Front-End/public/plans/tan-son-nhat/*.svg) và dữ liệu venue
(Front-End/public/data/venues/tan-son-nhat.json), đổi màu sang bảng màu dịu của ver2,
chiếu 705 điểm từ lat/lng sang toạ độ pixel bản vẽ (giống packages/core/src/projection.ts).

Chạy:  python3 scripts/build-map-data.py
"""
import colorsys, json, math, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
PLANS = ROOT / "Front-End/public/plans/tan-son-nhat"
VENUE = ROOT / "Front-End/public/data/venues/tan-son-nhat.json"
OUT = pathlib.Path(__file__).resolve().parents[1] / "src/data/plans.js"

R = 6378137


def merc(lat, lng):
    s = math.sin(math.radians(lat))
    return R * math.radians(lng), R * math.log((1 + s) / (1 - s)) / 2


def to_image(plan, lat, lng):
    a, e = plan["anchor"], plan["end"]
    sx, sy = merc(*a["latlng"])
    fx, fy = merc(*e["latlng"])
    span = e["image"][0] - a["image"][0]
    ux, uy = (fx - sx) / span, (fy - sy) / span
    ds = plan.get("depthScale") or 1
    px, py = merc(lat, lng)
    dx, dy = px - sx, py - sy
    sq = ux * ux + uy * uy
    return a["image"][0] + (dx * ux + dy * uy) / sq, a["image"][1] + (dx * uy - dy * ux) / (ds * sq)


def muted(hex_):
    """Màu gốc CorelDRAW -> bảng màu dịu ver2 (gần như trung tính, chỉ giữ chút xanh)."""
    hex_ = hex_.strip().lower()
    if hex_ in ("white", "#fff", "#ffffff"):
        return "#FFFFFF"
    if hex_ == "none":
        return None
    if not re.fullmatch(r"#[0-9a-f]{6}", hex_):
        return "#EFEFF1"
    r, g, b = (int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    if l > 0.97:
        return "#FFFFFF"
    if s > 0.25 and 0.5 < h < 0.65 and l > 0.7:  # xanh nhạt: khu chờ, kính
        return "#E7EEFB"
    if l < 0.55:
        return "#D6D6DB"
    if s > 0.35 and l < 0.8:  # màu đậm (cam, hồng đậm): khu kỹ thuật
        return "#E2E2E6"
    return "#EEEEF0"


def kv_color(hex_):
    """Màu khuôn viên (bản vẽ KV): nền sân bay, sân đỗ, cỏ, nhà ga khác, đường xe."""
    hex_ = hex_.strip().lower()
    return {
        "#f1f1f1": "#E6E6E9",   # nền khuôn viên
        "#e7e8e5": "#DCDCE0",   # đường băng, đường lăn, sân đỗ
        "#dee2e2": "#D6E0D3",   # cỏ giữa đường lăn
        "#e36c71": "#CBCBD1",   # nhà ga (khối)
        "#d69387": "#CBCBD1",
        "#373435": None,        # bóng đổ: bỏ
    }.get(hex_, "#F7F7F9")      # còn lại là đường xe


def to_merc(plan, ix, iy):
    """Ngược của to_image: pixel bản vẽ -> toạ độ Mercator."""
    a, e = plan["anchor"], plan["end"]
    sx, sy = merc(*a["latlng"])
    fx, fy = merc(*e["latlng"])
    span = e["image"][0] - a["image"][0]
    ux, uy = (fx - sx) / span, (fy - sy) / span
    ds = plan.get("depthScale") or 1
    p, q = ix - a["image"][0], (iy - a["image"][1]) * ds
    return sx + p * ux + q * uy, sy + p * uy - q * ux


def merc_to_image(plan, mx, my):
    a, e = plan["anchor"], plan["end"]
    sx, sy = merc(*a["latlng"])
    fx, fy = merc(*e["latlng"])
    span = e["image"][0] - a["image"][0]
    ux, uy = (fx - sx) / span, (fy - sy) / span
    ds = plan.get("depthScale") or 1
    dx, dy = mx - sx, my - sy
    sq = ux * ux + uy * uy
    return a["image"][0] + (dx * ux + dy * uy) / sq, a["image"][1] + (dx * uy - dy * ux) / (ds * sq)


def kv_matrix(kv, plan):
    """Ma trận affine (a b c d e f) đưa pixel KV về pixel của bản vẽ tầng."""
    pts = [(0, 0), (1000, 0), (0, 1000)]
    (x0, y0), (x1, y1), (x2, y2) = [merc_to_image(plan, *to_merc(kv, *p)) for p in pts]
    return [round((x1 - x0) / 1000, 6), round((y1 - y0) / 1000, 6), round((x2 - x0) / 1000, 6), round((y2 - y0) / 1000, 6), round(x0, 1), round(y0, 1)]


NUM = re.compile(r"-?\d*\.?\d+(?:e-?\d+)?")


def slim(d):
    return NUM.sub(lambda m: str(round(float(m.group()))), d).replace("  ", " ")


def parse_svg(path, color=None):
    txt = path.read_text(encoding="utf-8")
    css = {}
    for cls, body in re.findall(r"\.([a-z]+\d+)\s*\{([^}]*)\}", txt):
        css[cls] = body
    shapes = []
    for m in re.finditer(r"<(path|polygon|polyline|rect)\b([^>]*)/?>", txt):
        tag, attrs = m.groups()
        cls = re.search(r'class="([^"]*)"', attrs)
        cls = cls.group(1).split() if cls else []
        fill, stroke = "#EFEFF1", None
        for c in cls:
            body = css.get(c, "")
            f = re.search(r"fill:([^;]+)", body)
            if f:
                fill = f.group(1)
            if re.search(r"stroke:", body):
                w = re.search(r"stroke-width:([\d.]+)", body)
                stroke = float(w.group(1)) if w else 17
        if tag == "path":
            d = re.search(r'\sd="([^"]*)"', attrs)
            if not d:
                continue
            d = d.group(1)
        elif tag in ("polygon", "polyline"):
            p = re.search(r'points="([^"]*)"', attrs).group(1).split()
            d = "M" + " L".join(p) + (" Z" if tag == "polygon" else "")
        else:
            g = {k: float(v) for k, v in re.findall(r'\s(x|y|width|height)="([\d.]+)"', attrs)}
            x, y, w, h = g.get("x", 0), g.get("y", 0), g.get("width", 0), g.get("height", 0)
            d = f"M{x} {y}h{w}v{h}h{-w}Z"
        f = color(fill) if color else muted(fill)
        # nét: viền ngoài dày (>30) đậm hơn, vách trong mảnh
        sk = 2 if stroke and stroke > 30 else (1 if stroke else 0)
        if f is None and not sk:
            continue
        shapes.append([f or "none", sk, slim(d)])
    return shapes


def poly_of(d):
    """Đổi chuỗi path (M m L l H h V v C c Z z) thành danh sách đỉnh (bỏ qua độ cong)."""
    toks = re.findall(r"[MmLlHhVvCcZz]|-?\d+(?:\.\d+)?", d)
    pts, x, y, cmd, i = [], 0.0, 0.0, None, 0
    while i < len(toks):
        t = toks[i]
        if re.match(r"[A-Za-z]", t):
            cmd = t; i += 1
            if cmd in "Zz":
                continue
            continue
        n = {"M": 2, "m": 2, "L": 2, "l": 2, "H": 1, "h": 1, "V": 1, "v": 1, "C": 6, "c": 6}[cmd]
        a = [float(v) for v in toks[i:i + n]]; i += n
        if cmd in "ML": x, y = a
        elif cmd in "ml": x += a[0]; y += a[1]
        elif cmd == "H": x = a[0]
        elif cmd == "h": x += a[0]
        elif cmd == "V": y = a[0]
        elif cmd == "v": y += a[0]
        elif cmd == "C": x, y = a[4], a[5]
        elif cmd == "c": x += a[4]; y += a[5]
        pts.append((x, y))
        if cmd == "m": cmd = "l"
        if cmd == "M": cmd = "L"
    return pts


def inside(pt, poly):
    x, y, c = pt[0], pt[1], False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def area(poly):
    return abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]))) / 2


ROOM_FILLS = {"#EEEEF0", "#E7EEFB", "#E2E2E6"}


def poi_cat(p):
    if p["type"] == "gate" and re.match(r"^Cửa \d", p["name"]):
        return "gate"
    return p["group"] if p["group"] in ("procedure", "food", "restroom", "transport") else "service"


def tint(shapes, pois):
    """Gắn nhóm cho phòng có điểm nằm trong (phòng nhỏ nhất chứa điểm), để tô màu nhạt theo nhóm."""
    rooms = []
    for i, sh in enumerate(shapes):
        if sh[0] in ROOM_FILLS:
            poly = poly_of(sh[2])
            if len(poly) >= 3:
                rooms.append((area(poly), i, poly))
    rooms.sort()
    votes = {}
    for p in pois:
        for a, i, poly in rooms:
            if inside((p["x"], p["y"]), poly):
                votes.setdefault(i, []).append(poi_cat(p))
                break
    for i, cats in votes.items():
        best = max(set(cats), key=cats.count)
        shapes[i].append(best)
    return shapes


def geo(plan):
    """Thông số để đổi Mercator -> pixel bản vẽ: X = a0 + (mx - sx) / ux, Y = a1 - (my - sy) / (ux * ds).
    Bản vẽ TSN có anchor và end cùng vĩ độ nên trục bản vẽ không xoay so với bản đồ."""
    a, e = plan["anchor"], plan["end"]
    sx, sy = merc(*a["latlng"])
    fx, fy = merc(*e["latlng"])
    span = e["image"][0] - a["image"][0]
    ux, uy = (fx - sx) / span, (fy - sy) / span
    assert abs(uy) < 1e-9 * abs(ux) + 1e-12, "bản vẽ bị xoay, cần ma trận đầy đủ"
    return [round(sx, 3), round(sy, 3), ux, plan.get("depthScale") or 1, a["image"][0], a["image"][1]]


def others(v, cur, plan):
    """Nhãn nhà ga khác: đặt ở mép khối ga đó gần ga đang xem nhất (để mở bản đồ là thấy)."""
    cx, cy = plan["width"] / 2, plan["height"] / 2
    seen, out = set(), []
    for g in v["floors"]:
        b = g["buildingCode"]
        if b in ("KV", cur["buildingCode"]) or b in seen:
            continue
        seen.add(b)
        ids = {f["id"] for f in v["floors"] if f["buildingCode"] == b}
        pts = [to_image(plan, l["lat"], l["lng"]) for l in v["locations"] if l["floorId"] in ids]
        x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
        y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
        nx, ny = min(max(cx, x0), x1), min(max(cy, y0), y1)        # điểm gần nhất trong khối
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        out.append({"code": b, "x": round(nx + (mx - nx) * 0.12), "y": round(ny + (my - ny) * 0.12)})
    return out


def main():
    v = json.loads(VENUE.read_text(encoding="utf-8"))
    types = {t["code"]: t for t in v["types"]}
    floors = []
    for f in v["floors"]:
        if f["buildingCode"] == "KV":
            continue
        plan = f["plan"]
        svg = PLANS / pathlib.Path(plan["imageUrl"]).name
        pois = []
        for loc in v["locations"]:
            if loc["floorId"] != f["id"]:
                continue
            x, y = to_image(plan, loc["lat"], loc["lng"])
            pois.append({
                "id": loc["id"], "name": loc["name"], "type": loc["type"],
                "group": types.get(loc["type"], {}).get("groupName", "service"),
                "x": round(x), "y": round(y), "area": loc.get("area") or "",
                "hours": loc.get("openingHours") or "",
                "desc": (loc.get("description") or "")[:200],
            })
        # Đồ thị lối đi của tầng (để tìm đường bằng Dijkstra), toạ độ pixel bản vẽ.
        nodes = [n for n in v["walkways"]["nodes"] if n["floorId"] == f["id"]]
        idx = {n["id"]: i for i, n in enumerate(nodes)}
        walk = {
            "n": [[round(c) for c in to_image(plan, n["lat"], n["lng"])] for n in nodes],
            "e": [[idx[e["from"]], idx[e["to"]]] for e in v["walkways"]["edges"] if e["from"] in idx and e["to"] in idx],
        }
        floors.append({
            "id": f["id"], "building": f["buildingCode"], "level": f["level"],
            "name": f["name"], "w": plan["width"], "h": plan["height"],
            "shapes": tint(parse_svg(svg), pois), "pois": pois, "geo": geo(plan), "walk": walk,
            # mét trên mỗi pixel bản vẽ (Mercator x cos vĩ độ)
            "mpp": round(geo(plan)[2] * math.cos(math.radians(plan["anchor"]["latlng"][0])), 6),
            # Tâm các nhà ga khác, quy về toạ độ tầng này (để gắn nhãn chạm-để-chuyển).
            "others": others(v, f, plan),
        })
    OUT.parent.mkdir(parents=True, exist_ok=True)
    body = json.dumps(floors, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text("// Sinh tự động bởi scripts/build-map-data.py, đừng sửa tay.\n"
                   "export default " + body + ";\n", encoding="utf-8")
    print(OUT, f"{len(body)/1024:.0f} KB", [(x["building"], x["level"], len(x["shapes"]), len(x["pois"])) for x in floors])


if __name__ == "__main__":
    main()
