"""Sinh mặt bằng mẫu cho các toà nhà khuôn viên IUH (12 Nguyễn Văn Bảo, Gò Vấp) -> src/data/iuh.js.

Đường bao toà nhà là thật, lấy từ OpenStreetMap (scripts/iuh-buildings.json, © OpenStreetMap contributors, ODbL).
Số tầng và cách chia phòng bên trong là DỮ LIỆU MẪU để thử app, không phải mặt bằng thật của trường.

Mỗi toà: xoay theo cạnh dài, chạy một hành lang dọc giữa (toà hẹp thì hành lang lệch một bên), chia phòng
hai bên hành lang mỗi phòng chừng 8 m, cắt theo đường bao. Thang bộ ở hai đầu, thang máy ở giữa, vị trí thang
giống nhau ở mọi tầng để chỉ đường lên xuống được. Mã toà trong app có tiền tố IUH_ (IUH_A, IUH_E...) để không trùng mã toà ở địa điểm khác. Toạ độ mặt bằng là Mercator chia 0,1 m nên nền phố OSM
khớp đúng chỗ (geo = [x0, y0, 0.1, 1, 0, 0], cùng kiểu với mặt bằng sân bay).

Chạy: python3 scripts/build-iuh-data.py
"""
import json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = json.load(open(os.path.join(HERE, 'iuh-buildings.json'), encoding='utf-8'))
OUT = os.path.join(HERE, '..', 'src', 'data', 'iuh.js')
R = 6378137
UNIT = 0.1  # mét Mercator cho mỗi đơn vị mặt bằng


def merc(lng, lat):
    s = math.sin(math.radians(lat))
    return R * math.radians(lng), R * math.log((1 + s) / (1 - s)) / 2


# Số tầng và công năng: mẫu, chọn cho giống một khuôn viên đại học.
# special: {tầng: [(loại, tên), ...]}; kind: loại phòng mặc định của tầng còn lại.
PROGRAM = {
    'A': dict(floors=7, area='Phòng ban', special={
        1: [('entrance', 'Sảnh nhà A'), ('office', 'Phòng Đào tạo'), ('office', 'Phòng Công tác sinh viên'), ('service', 'Bộ phận một cửa')],
        7: [('hall', 'Hội trường A7')]}),
    'B': dict(floors=7, area='Giảng đường', special={1: [('entrance', 'Sảnh nhà B'), ('office', 'Văn phòng khoa Cơ khí')]}),
    'C': dict(floors=4, area='Căn tin', special={1: [('entrance', 'Sảnh nhà C'), ('food', 'Căn tin'), ('food', 'Cà phê sinh viên')]}),
    'D': dict(floors=5, area='Thí nghiệm', kind='lab', special={1: [('entrance', 'Sảnh nhà D'), ('office', 'Văn phòng khoa Hoá')]}),
    'E': dict(floors=4, area='Giảng đường', special={
        1: [('entrance', 'Sảnh chính'), ('office', 'Văn phòng khoa'), ('library', 'Thư viện'), ('food', 'Cà phê')],
        2: [('lab', 'Phòng thí nghiệm E2')],
        4: [('hall', 'Hội trường E4')]}),
    'F': dict(floors=5, area='Giảng đường', special={1: [('entrance', 'Sảnh nhà F'), ('office', 'Văn phòng khoa Điện')]}),
    'H': dict(floors=7, area='Thư viện', special={
        1: [('entrance', 'Sảnh nhà H'), ('library', 'Thư viện trung tâm')],
        2: [('library', 'Phòng đọc tầng 2')]}),
    'T': dict(floors=5, area='Xưởng thực hành', kind='lab', special={1: [('entrance', 'Sảnh nhà T')]}),
    'V': dict(floors=9, area='Giảng đường', special={1: [('entrance', 'Sảnh nhà V'), ('office', 'Văn phòng khoa Công nghệ thông tin')],
                                                       6: [('lab', 'Phòng máy V6')], 7: [('lab', 'Phòng máy V7')]}),
    'X': dict(floors=12, area='Giảng đường', special={
        1: [('entrance', 'Sảnh nhà X'), ('service', 'Lối xuống tầng hầm, Cổng 4'), ('food', 'Cà phê nhà X')],
        5: [('lab', 'Phòng thí nghiệm X5')], 6: [('lab', 'Phòng thí nghiệm X6')], 12: [('hall', 'Hội trường X12')]}),
    'KTXG': dict(floors=10, area='Phòng ở', kind='dorm', special={1: [('entrance', 'Sảnh ký túc xá G'), ('office', 'Ban quản lý ký túc xá')]}),
    'KTXH': dict(floors=10, area='Phòng ở', kind='dorm', special={1: [('entrance', 'Sảnh ký túc xá H'), ('food', 'Căn tin ký túc xá')]}),
}
NAMES = {'KTXG': 'Ký túc xá G', 'KTXH': 'Ký túc xá H'}
GROUP = {'restaurant': 'food', 'staircase': 'transport', 'elevator': 'transport'}
TYPE = {'food': 'restaurant'}

CORRIDOR = 30  # 3 m
CELL = 85  # chừng 8,5 m mỗi phòng


def rot(p, a):
    c, s = math.cos(a), math.sin(a)
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def area(poly):
    return sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly))) / 2


def centroid(poly):
    a = area(poly)
    if abs(a) < 1e-9:
        return (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly))
    cx = cy = 0
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[(i + 1) % len(poly)]
        c = x1 * y2 - x2 * y1; cx += (x1 + x2) * c; cy += (y1 + y2) * c
    return (cx / (6 * a), cy / (6 * a))


def clip(subject, rect):
    """Sutherland–Hodgman: cắt đa giác (có thể lõm) theo hình chữ nhật thẳng trục."""
    u0, v0, u1, v1 = rect
    edges = [(lambda p: p[0] >= u0, lambda a, b: (u0, a[1] + (b[1] - a[1]) * (u0 - a[0]) / (b[0] - a[0]))),
             (lambda p: p[0] <= u1, lambda a, b: (u1, a[1] + (b[1] - a[1]) * (u1 - a[0]) / (b[0] - a[0]))),
             (lambda p: p[1] >= v0, lambda a, b: (a[0] + (b[0] - a[0]) * (v0 - a[1]) / (b[1] - a[1]), v0)),
             (lambda p: p[1] <= v1, lambda a, b: (a[0] + (b[0] - a[0]) * (v1 - a[1]) / (b[1] - a[1]), v1))]
    out = subject
    for inside, cross in edges:
        if not out:
            break
        src, out = out, []
        for i in range(len(src)):
            a, b = src[i - 1], src[i]
            if inside(b):
                if not inside(a):
                    out.append(cross(a, b))
                out.append(b)
            elif inside(a):
                out.append(cross(a, b))
    return out


def inside(p, poly):
    x, y = p; hit = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i - 1], poly[i]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            hit = not hit
    return hit


def path(poly):
    return 'M' + ' L'.join('%.0f %.0f' % p for p in poly) + 'Z'


def build(b):
    code = b['code']; prog = PROGRAM[code]
    m = [merc(*p) for p in b['pts']]
    if m[0] == m[-1]:
        m = m[:-1]
    x0 = min(p[0] for p in m) - 20; y0 = max(p[1] for p in m) + 20
    poly = [((x - x0) / UNIT, (y0 - y) / UNIT) for x, y in m]
    if area(poly) < 0:
        poly = poly[::-1]
    lat = sum(p[1] for p in b['pts']) / len(b['pts'])
    mpp = UNIT * math.cos(math.radians(lat))
    # Hướng chính: cạnh của hình chữ nhật bao nhỏ nhất.
    best = None
    for i in range(len(poly)):
        (ax, ay), (bx, by) = poly[i - 1], poly[i]
        a = -math.atan2(by - ay, bx - ax)
        q = [rot(p, a) for p in poly]
        us = [p[0] for p in q]; vs = [p[1] for p in q]
        s = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or s < best[0]:
            best = (s, a, q)
    _, ang, q = best
    us = [p[0] for p in q]; vs = [p[1] for p in q]
    if max(us) - min(us) < max(vs) - min(vs):  # để trục u là cạnh dài
        ang -= math.pi / 2
        q = [rot(p, -math.pi / 2) for p in q]
        us = [p[0] for p in q]; vs = [p[1] for p in q]
    u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
    back = lambda p: rot(p, -ang)
    width = v1 - v0
    if width >= 120:
        vc = (v0 + v1) / 2
        bands = [(v0, vc - CORRIDOR / 2), (vc + CORRIDOR / 2, v1)]
    else:  # toà hẹp: hành lang một bên
        vc = v1 - CORRIDOR / 2
        bands = [(v0, v1 - CORRIDOR)]
    n = max(2, round((u1 - u0) / (CELL if len(bands) > 1 else 60)))
    step = (u1 - u0) / n
    cells = []  # (side, idx, local polygon)
    for side, (a, z) in enumerate(bands):
        for i in range(n):
            c = clip(q, (u0 + i * step, a, u0 + (i + 1) * step, z))
            if len(c) >= 3 and abs(area(c)) > 0.25 * step * (z - a):
                cells.append((side, i, c))
    # Hành lang: mỗi phòng một cửa ra trục giữa, nối các cửa theo thứ tự dọc toà.
    doors = sorted({round(centroid(c[2])[0]) for c in cells})
    spine = [(u, vc) for u in doors]
    # Gán công năng cố định (giống nhau mọi tầng): thang bộ hai đầu dãy 0, thang máy giữa dãy cuối, vệ sinh đầu dãy cuối.
    side0 = [c for c in cells if c[0] == 0]
    last = [c for c in cells if c[0] == len(bands) - 1]
    fixed = {}
    if side0:
        fixed[id(side0[0])] = ('staircase', 'Cầu thang 1')
        if len(cells) > 6:
            fixed[id(side0[-1])] = ('staircase', 'Cầu thang 2')
    pool = [c for c in last if id(c) not in fixed]
    if prog['floors'] >= 4 and pool:
        fixed[id(pool[len(pool) // 2])] = ('elevator', 'Thang máy')
    pool = [c for c in last if id(c) not in fixed]
    if pool:
        fixed[id(pool[0])] = ('restroom', 'Nhà vệ sinh')
        if len(pool) > 4:
            fixed[id(pool[-1])] = ('restroom', 'Nhà vệ sinh')
    free_order = [c for c in cells if id(c) not in fixed]
    # Sảnh ở giữa dãy 0 nếu còn trống.
    mid0 = [c for c in side0 if id(c) not in fixed]
    lobby = mid0[len(mid0) // 2] if mid0 else (free_order[0] if free_order else None)

    floors = []
    name = NAMES.get(code, 'Nhà ' + code)
    for lv in range(1, prog['floors'] + 1):
        special = list(prog['special'].get(lv, []))
        kind = prog.get('kind', 'classroom')
        roles = dict(fixed)
        rest = [c for c in free_order]
        if special and special[0][0] == 'entrance' and lobby is not None:
            roles[id(lobby)] = special.pop(0)
            rest = [c for c in rest if c is not lobby]
        for c in rest:
            if special:
                roles[id(c)] = special.pop(0)
        k = 0
        pois, shapes, rooms = [], [['#FFFFFF', 2, path([back(p) for p in q])]], []
        for c in cells:
            role = roles.get(id(c))
            if role is None:
                k += 1
                if kind == 'dorm':
                    role = ('dorm', 'Phòng %d%02d' % (lv, k))
                elif kind == 'lab':
                    role = ('lab', '%s%d.%02d Thực hành' % (code.replace('KTX', ''), lv, k))
                else:
                    role = ('classroom', '%s%d.%02d' % (code.replace('KTX', ''), lv, k))
            typ, label = role
            typ = TYPE.get(typ, typ)
            group = GROUP.get(typ, typ)
            poly = [back(p) for p in c[2]]
            shapes.append(['#EEEEF0', 1, path(poly), group])
            rooms.append((c, typ, group, label, back(centroid(c[2]))))
        # Lối đi
        nodes = [back(p) for p in spine]
        edges = [[i, i + 1] for i in range(len(nodes) - 1)]
        for idx, (c, typ, group, label, at) in enumerate(rooms):
            near = doors.index(round(centroid(c[2])[0]))
            nodes.append(at)
            edges.append([near, len(nodes) - 1])
            pois.append({'name': label, 'id': '%s%d_%d' % (code, lv, idx), 'type': typ, 'group': group,
                         'x': round(at[0]), 'y': round(at[1]), 'area': prog['area'] if typ in ('classroom', 'lab', 'dorm') else ''})
        what = ', '.join(s[1] for s in prog['special'].get(lv, []) if s[0] != 'entrance') or \
            {'dorm': 'Phòng ở', 'lab': 'Phòng thực hành'}.get(kind, 'Phòng học')
        xs = [p[0] for p in poly_all(shapes)]; ys = [p[1] for p in poly_all(shapes)]
        floors.append({
            'building': 'IUH_' + code, 'level': lv, 'id': '%s%d' % (code, lv), 'name': 'Tầng %d · %s' % (lv, what),
            'w': round(max(xs) + 20), 'h': round(max(ys) + 20), 'mpp': round(mpp, 6),
            'geo': [round(x0, 3), round(y0, 3), UNIT, 1, 0, 0],
            # Khung bao đường bao toà, để bản đồ mở vừa cả toà (toà nghiêng thì điểm không phủ hết tường).
            'frame': [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))],
            'pois': pois, 'shapes': shapes,
            'walk': {'n': [[round(x), round(y)] for x, y in nodes], 'e': edges},
        })
    c = centroid([back(p) for p in q])
    spot = [round(math.degrees(2 * math.atan(math.exp((y0 - c[1] * UNIT) / R)) - math.pi / 2), 6),
            round(math.degrees((x0 + c[0] * UNIT) / R), 6)]
    return floors, {'code': 'IUH_' + code, 'name': name, 'area': prog['area'], 'spot': spot, 'floors': prog['floors']}


def poly_all(shapes):
    pts = []
    for s in shapes:
        for tok in s[2].replace('M', '').replace('Z', '').split(' L'):
            x, y = tok.split()
            pts.append((float(x), float(y)))
    return pts


all_floors, meta = [], []
for b in SRC['buildings']:
    f, info = build(b)
    all_floors += f
    meta.append(info)
order = ['E', 'A', 'B', 'C', 'D', 'F', 'H', 'T', 'V', 'X', 'KTXG', 'KTXH']
meta.sort(key=lambda x: order.index(x['code'][4:]))
# Nền khuôn viên: ranh giới trường và đường quanh trường (scripts/iuh-ground.json, từ OpenStreetMap).
# Vẽ dưới các toà khi thu nhỏ bản đồ, thay cho nền phố OSM cho gọn, giống bản vẽ khuôn viên trước đây.
G = json.load(open(os.path.join(HERE, 'iuh-ground.json'), encoding='utf-8'))
cm = [merc(*p) for p in G['campus']]
gx0 = min(p[0] for p in cm) - 300; gy0 = max(p[1] for p in cm) + 300
gx1 = max(p[0] for p in cm) + 300; gy1 = min(p[1] for p in cm) - 300
gp = lambda m: ((m[0] - gx0) / UNIT, (gy0 - m[1]) / UNIT)
CC = centroid([gp(q) for q in cm])
WIDTH = {'secondary': 16, 'secondary_link': 10, 'tertiary': 12, 'residential': 9, 'service': 5, 'footway': 2.5}
roads, names = [], {}
for r in G['roads']:
    m = [merc(*p) for p in r['pts']]
    if not any(gx0 <= x <= gx1 and gy1 <= y <= gy0 for x, y in m):
        continue
    pts = [gp(q) for q in m]
    roads.append([WIDTH.get(r['hw'], 4) / UNIT, 'M' + ' L'.join('%.0f %.0f' % q for q in pts)])
    if r['name'] and r['hw'] != 'service' and not r['name'].startswith('Hẻm'):
        # Tên đường đặt trên đoạn đủ dài gần trường nhất, xoay theo đoạn đó, giữ chữ không lộn ngược.
        for i in range(len(pts) - 1):
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            if math.hypot(bx - ax, by - ay) < 250:
                continue
            mid = ((ax + bx) / 2, (ay + by) / 2)
            far = math.dist(mid, CC)
            if far < names.get(r['name'], (1e9,))[0]:
                ang = math.degrees(math.atan2(by - ay, bx - ax))
                ang = ang - 180 if ang > 90 else ang + 180 if ang < -90 else ang
                names[r['name']] = (far, round(mid[0]), round(mid[1]), round(ang, 1))
roads.sort(key=lambda r: r[0])  # đường nhỏ vẽ trước, đường lớn đè lên
GROUND = {
    'geo': [round(gx0, 3), round(gy0, 3), UNIT, 1, 0, 0],
    'campus': 'M' + ' L'.join('%.0f %.0f' % gp(q) for q in cm) + 'Z',
    'roads': [[round(w), d] for w, d in roads],
    'names': [[n, x, y, a] for n, (far, x, y, a) in names.items() if far < 2500],
}
with open(OUT, 'w', encoding='utf-8') as fh:
    fh.write('// Sinh tự động bởi scripts/build-iuh-data.py, đừng sửa tay.\n')
    fh.write('// Đường bao toà nhà: © OpenStreetMap contributors (ODbL). Số tầng và phòng bên trong là dữ liệu mẫu.\n')
    fh.write('export const IUH_GROUND = ' + json.dumps(GROUND, ensure_ascii=False, separators=(',', ':')) + ';\n')
    fh.write('export const IUH_BUILDINGS = ' + json.dumps(meta, ensure_ascii=False) + ';\n')
    fh.write('export default ' + json.dumps(all_floors, ensure_ascii=False, separators=(',', ':')) + ';\n')
print(len(meta), 'toà,', len(all_floors), 'tầng,', sum(len(f['pois']) for f in all_floors), 'điểm ->', os.path.relpath(OUT))
for x in meta:
    fl = [f for f in all_floors if f['building'] == x['code']]
    print(' ', x['code'], x['floors'], 'tầng', len(fl[0]['pois']), 'phòng/tầng', 'spot', x['spot'])
