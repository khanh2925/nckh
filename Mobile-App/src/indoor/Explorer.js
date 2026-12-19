import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  BackHandler,
  Platform,
  TextInput,
  KeyboardAvoidingView,
  StatusBar,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { surface, selected as activeSurface, venueColors } from './palette';
import { floorName } from './venue';
import Stack3D from './Stack3D';
import { planRoute, floorOf } from './route';
import { ui, brand, muted, border, Tap, Square, Button, Heading, Sheet, PlaceRow, Entry, Field } from './Kit';
import { venues, groups, points, blocks, areas, locationOf, buildingOf, search } from './catalog';
import Home, { SearchBar, Shortcuts } from './Home';
import Plan from './Plan';
import Journey from './Journey';
import World from './World';

function Find({ app, originMode }) {
  const { building, site, items, visit, back, category, setFrom, all, origin, dest } = app;
  const query = app.query,
    setQuery = app.setQuery;
  const cat = category,
    setCat = app.setCategory;
  const filtered = originMode
    ? items.filter((p) => p.uid !== dest?.uid)
    : cat
      ? items.filter((p) => p.cat === cat)
      : all;
  const list = search(filtered, query);
  const menu = !originMode && !cat && !query.trim();
  return (
    <View style={ui.flex}>
      <Heading back={back}>{originMode ? 'Điểm xuất phát' : cat ? groups[cat][0] : 'Tìm địa điểm'}</Heading>
      <View style={{ marginHorizontal: 20, marginBottom: 10 }}>
        <Field query={query} setQuery={setQuery} hint={originMode ? 'Tên mốc gần bạn' : site.hint} />
      </View>
      {menu ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>
          <Text style={[ui.meta, { marginTop: 8 }]}>
            {blocks[building.code]}, {areas[building.code]}
          </Text>
          {[...new Set([site.primary, ...app.quick, ...items.map((p) => p.cat)])].map((key) => (
            <Entry key={key} icon={groups[key][1]} title={groups[key][0]} onPress={() => setCat(key)} />
          ))}
        </ScrollView>
      ) : (
        <FlatList
          key={cat || 'all'}
          data={list}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(p) => p.uid}
          contentContainerStyle={ui.content}
          ListEmptyComponent={
            <View style={{ paddingTop: 42, alignItems: 'center', gap: 16 }}>
              <Icon name="search" color={muted} size={30} />
              <Text style={ui.label}>Chưa tìm thấy địa điểm</Text>
              <Button
                secondary
                onPress={() => {
                  setQuery('');
                  setCat(null);
                }}
              >
                Xóa bộ lọc
              </Button>
            </View>
          }
          renderItem={({ item }) => (
            <Entry
              title={item.name}
              icon={groups[item.cat][1]}
              active={originMode && origin?.uid === item.uid}
              sub={locationOf(item) + (item.area ? ', ' + item.area : '')}
              onPress={() => (originMode ? setFrom(item) : visit(item))}
            />
          )}
        />
      )}
    </View>
  );
}

function MapPage({ app }) {
  const {
    page,
    site,
    building,
    level,
    setPanel,
    back,
    choose,
    visit,
    dest,
    origin,
    saved,
    toggleSaved,
    route,
    stepIndex,
    setStepIndex,
    begin,
    swap,
    go,
    home,
    quick,
  } = app;
  const moving = page === 'walk',
    routing = moving || page === 'route',
    detail = page === 'place';
  const current = moving ? route.steps[stepIndex] : null;
  const last = moving && stepIndex === route.steps.length - 1;
  // Bước đi thang, và bước đầu tiên sau khi ra khỏi thang ở tầng mới.
  const transfer = current?.transfer;
  const arrived = moving && stepIndex > 0 ? route.steps[stepIndex - 1].transfer : null;
  const visibleLevel = current?.level ?? level;
  const floor = floorOf(building.code, visibleLevel);
  const leg = routing ? route.legs.find((x) => x.floor === floor) : null;
  const selected = dest?.level === visibleLevel && page !== 'map' ? dest : null;
  const hasSaved = saved.some((p) => p.uid === dest?.uid);
  const visible = app.items.filter((p) => p.level === visibleLevel);
  // Các toà khác cùng địa điểm, vẽ mờ quanh toà đang xem khi thu nhỏ bản đồ (chỉ ở trang bản đồ, không khi chỉ đường).
  const neighbors = useMemo(
    () =>
      page === 'map'
        ? site.buildings
            .filter((c) => c !== building.code)
            .map((c) => {
              const b = buildingOf(c);
              return { code: c, name: blocks[c], floor: b.floors.find((f) => f.level === b.defaultLevel) || b.floors[0] };
            })
        : null,
    [page, site, building.code],
  );
  // Xem các tầng xếp chồng (3D), chỉ có ở toà nhiều tầng, không dùng khi đang đi bộ.
  const [stack, setStack] = useState(false);
  const canStack = building.floors.length > 1 && (page === 'map' || page === 'route');
  const show3D = stack && canStack;
  return (
    <View style={ui.flex}>
      {moving ? (
        <View style={[ui.row, { padding: 18, backgroundColor: brand, gap: 14 }]}>
          <Icon name={current.icon} color="white" size={33} />
          <View style={ui.flex}>
            <Text style={[ui.head, { color: 'white' }]}>{current.text}</Text>
            <Text style={[ui.meta, { color: '#EDFFFB' }]}>
              {floorName(visibleLevel)}, bước {stepIndex + 1} trên {route.steps.length}
            </Text>
          </View>
        </View>
      ) : routing ? (
        <View style={[ui.row, { paddingHorizontal: 10, paddingVertical: 10 }]}>
          <Square name="arrow-left" label="Quay lại" onPress={back} />
          <View style={[ui.flex, { gap: 6 }]}>
            <Tap label="Đổi điểm đi" style={ui.row} onPress={() => setPanel('origin')}>
              <Icon name="locate" size={18} color={brand} />
              <Text numberOfLines={1} style={[ui.flex, ui.text]}>
                {origin.name}
              </Text>
            </Tap>
            <View style={ui.row}>
              <Icon name="map-pin" color={brand} size={18} />
              <Text style={[ui.label, ui.flex]} numberOfLines={1}>
                {dest.name}
              </Text>
            </View>
          </View>
          <Square name="arrow-up-down" label="Đảo chiều" onPress={swap} />
        </View>
      ) : (
        <View style={[ui.row, { paddingHorizontal: 10, minHeight: 70, gap: 6 }]}>
          <Square name="arrow-left" label="Quay lại" onPress={back} />
          <Tap style={ui.flex} onPress={() => setPanel(site.buildings.length > 1 ? 'blocks' : 'sites')}>
            <Text style={ui.label} numberOfLines={1}>
              {site.title}
            </Text>
            <Text style={ui.meta}>
              {blocks[building.code]}, {areas[building.code]}
            </Text>
          </Tap>
          <Tap
            style={[
              ui.row,
              {
                gap: 6,
                minHeight: 44,
                borderRadius: 14,
                paddingHorizontal: 10,
                backgroundColor: activeSurface,
              },
            ]}
            onPress={() => setPanel('levels')}
          >
            <Icon name="layers" size={17} color={brand} />
            <Text style={ui.action}>{floorName(visibleLevel)}</Text>
            <Icon name="down" color={brand} size={15} />
          </Tap>
        </View>
      )}
      <View style={ui.flex}>
        {show3D ? (
          <Stack3D
            building={building}
            level={visibleLevel}
            route={page === 'route' ? route : null}
            onPick={(lv) => {
              app.setLevel(lv);
              setStack(false);
            }}
          />
        ) : (
        <Plan
          key={[building.code, visibleLevel, page, selected?.uid, origin?.uid, stepIndex].join('/')}
          floor={floor}
          items={visible}
          selected={selected}
          origin={origin?.level === visibleLevel ? origin : null}
          track={leg?.pts}
          transfer={leg && route.legs.length > 1 ? leg.lift || leg.pts[0] : null}
          step={current?.at}
          onSelect={(p) => (routing ? setPanel('steps') : visit(p))}
          neighbors={neighbors}
          title={blocks[building.code]}
          ground={site.ground}
          onBuilding={(c) => app.change(site, c)}
        />
        )}
        {canStack && (
          <Tap
            label={show3D ? 'Xem mặt bằng' : 'Xem các tầng 3D'}
            onPress={() => setStack(!show3D)}
            style={[styles.view3d, show3D && { backgroundColor: brand }]}
          >
            <Text style={[styles.view3dText, show3D && { color: 'white' }]}>{show3D ? '2D' : '3D'}</Text>
          </Tap>
        )}
        {moving && route.legs.length > 1 && (
          <View pointerEvents="none" style={[styles.floorTag, arrived && styles.floorTagNew]}>
            <Icon name="layers" size={17} color={arrived ? 'white' : brand} />
            <Text style={[ui.action, arrived && { color: 'white' }]}>
              {arrived ? `Đã tới ${floorName(visibleLevel)}` : floorName(visibleLevel)}
            </Text>
          </View>
        )}
      </View>
      <View
        style={[
          ui.panel,
          { borderTopLeftRadius: 0, borderTopRightRadius: 0, paddingHorizontal: 18, paddingTop: 16 },
        ]}
      >
        {page === 'map' ? (
          <>
            <SearchBar site={site} openSearch={() => choose()} qr={() => setPanel('qr')} />
            <Shortcuts items={[site.primary, ...quick].slice(0, 4)} choose={choose} legend />
          </>
        ) : detail ? (
          <>
            <View style={ui.row}>
              <View style={ui.flex}>
                <Text style={ui.title}>{dest.name}</Text>
                <Text style={ui.meta}>{[locationOf(dest), dest.area || groups[dest.cat][0]].join(', ')}</Text>
              </View>
              <Square
                name="bookmark"
                label={hasSaved ? 'Bỏ lưu' : 'Lưu địa điểm'}
                color={brand}
                filled={hasSaved}
                onPress={() => toggleSaved(dest)}
              />
              <Square
                name="map"
                label="Xem toàn bộ tầng"
                style={{ backgroundColor: surface }}
                onPress={app.viewMap}
              />
            </View>
            <Button icon="navigation" onPress={begin}>
              Chỉ đường
            </Button>
          </>
        ) : moving && transfer ? (
          <>
            <View style={[ui.row, { gap: 10 }]}>
              <FloorBox level={transfer.from} />
              <Icon name={transfer.to > transfer.from ? 'arrow-up' : 'arrow-down'} size={22} color={brand} />
              <FloorBox level={transfer.to} active />
              <Text style={[ui.label, ui.flex, { marginLeft: 4 }]} numberOfLines={2}>
                {transfer.lift
                  ? `Bấm ${transfer.to === 0 ? 'T' : transfer.to} trong thang`
                  : `${transfer.to > transfer.from ? 'Lên' : 'Xuống'} ${Math.abs(transfer.to - transfer.from)} tầng`}
              </Text>
            </View>
            <View style={ui.row}>
              <Button secondary onPress={back}>
                Dừng
              </Button>
              <Button style={ui.flex} onPress={() => setStepIndex(stepIndex + 1)}>
                Đã tới {floorName(transfer.to)}
              </Button>
            </View>
          </>
        ) : moving ? (
          <>
            <View style={ui.between}>
              <Text style={[ui.label, ui.flex]}>{dest.name}</Text>
              <Tap onPress={() => setPanel('steps')}>
                <Text style={ui.action}>Các bước</Text>
              </Tap>
            </View>
            <View style={ui.row}>
              <Button secondary onPress={back}>
                Dừng
              </Button>
              <Button style={ui.flex} onPress={last ? home : () => setStepIndex(stepIndex + 1)}>
                {last ? 'Hoàn tất' : 'Bước tiếp'}
              </Button>
            </View>
          </>
        ) : (
          <>
            <View style={ui.between}>
              <Text style={ui.title}>
                {route.minutes} phút, {route.meters} m
              </Text>
              <Tap onPress={() => setPanel('steps')} style={ui.row}>
                <Text style={ui.action}>{route.steps.length} bước</Text>
                <Icon name="chevron-right" color={brand} size={17} />
              </Tap>
            </View>
            {route.legs.length > 1 && (
              <View style={ui.row}>
                {route.legs.map((l) => (
                  <Button
                    key={l.floor.id}
                    secondary={l.floor !== floor}
                    style={[ui.flex, { minHeight: 42 }]}
                    onPress={() => app.setLevel(l.floor.level)}
                  >
                    {floorName(l.floor.level)}
                  </Button>
                ))}
              </View>
            )}
            <Button
              icon="navigation"
              onPress={() => {
                setStepIndex(0);
                go('walk');
              }}
            >
              Mô phỏng đi bộ
            </Button>
          </>
        )}
      </View>
    </View>
  );
}

function Manager({ app }) {
  const [name, setName] = useState('');
  const [building, setBuilding] = useState('');
  const [kind, setKind] = useState(venues[1]);
  const [floors, setFloors] = useState('1');
  const create = app.page === 'create';
  const count = Number(floors);
  const valid = !!name.trim() && !!building.trim() && Number.isInteger(count) && count > 0 && count <= 99;
  const save = () => {
    if (valid) {
      app.setDrafts([{ name: name.trim(), building: building.trim(), kind, floors: count }, ...app.drafts]);
      app.go('manage');
    }
  };
  return (
    <KeyboardAvoidingView style={ui.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Heading back={app.back}>{create ? 'Tạo địa điểm' : 'Quản lý địa điểm'}</Heading>
      <ScrollView
        contentContainerStyle={[ui.content, { gap: 16, paddingTop: 10 }]}
        keyboardShouldPersistTaps="handled"
      >
        {create ? (
          <>
            <Text style={ui.label}>Tên địa điểm</Text>
            <TextInput
              style={[ui.field, ui.text]}
              placeholder="Ví dụ: Đại học IUH"
              placeholderTextColor={muted}
              value={name}
              onChangeText={setName}
              maxLength={80}
            />
            <Text style={ui.label}>Loại hình</Text>
            <View style={{ gap: 8 }}>
              {venues.map((v) => (
                <Tap
                  key={v.key}
                  selected={v === kind}
                  onPress={() => setKind(v)}
                  style={[ui.row, ui.field, { backgroundColor: kind === v ? activeSurface : surface }]}
                >
                  <Icon name={v.icon} color={kind === v ? brand : muted} />
                  <Text style={[ui.text, ui.flex]}>{v.kind}</Text>
                  {kind === v && <Icon name="check" color={brand} />}
                </Tap>
              ))}
            </View>
            <Text style={ui.label}>Tòa nhà</Text>
            <TextInput
              style={[ui.field, ui.text]}
              value={building}
              onChangeText={setBuilding}
              maxLength={50}
              placeholder="Ví dụ: Nhà E"
              placeholderTextColor={muted}
            />
            <Text style={ui.label}>Số tầng</Text>
            <TextInput
              style={[ui.field, ui.text]}
              keyboardType="number-pad"
              maxLength={2}
              value={floors}
              onChangeText={(t) => setFloors(t.replace(/\D/g, ''))}
            />
            <Button disabled={!valid} onPress={save}>
              Lưu bản nháp
            </Button>
          </>
        ) : (
          <>
            <Button icon="plus" onPress={() => app.go('create')}>
              Tạo địa điểm
            </Button>
            <Text style={[ui.head, { marginTop: 8 }]}>Đang hoạt động</Text>
            {venues.map((v) => (
              <Tap
                key={v.key}
                label={v.title}
                onPress={() => app.change(v, v.buildings[0])}
                style={[ui.row, ui.line, { paddingBottom: 14, gap: 14 }]}
              >
                <View
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 15,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: surface,
                  }}
                >
                  <Icon name={v.icon} weight="duotone" color={venueColors[v.key]} size={26} />
                </View>
                <View style={ui.flex}>
                  <Text style={ui.label}>{v.title}</Text>
                  <Text style={ui.meta}>
                    {v.kind},{' '}
                    {v.buildings.length > 1 ? v.buildings.length + ' ' + v.unit : blocks[v.buildings[0]]}
                  </Text>
                </View>
                <Icon name="chevron-right" color={muted} size={20} />
              </Tap>
            ))}
            {app.drafts.length > 0 && <Text style={[ui.head, { marginTop: 8 }]}>Bản nháp</Text>}
            {app.drafts.map((d, i) => (
              <View key={i} style={[ui.row, ui.line, { paddingBottom: 14 }]}>
                <Icon name={d.kind.icon} color={brand} />
                <View style={ui.flex}>
                  <Text style={ui.label}>{d.name}</Text>
                  <Text style={ui.meta}>
                    {d.kind.kind}, {d.building}, {d.floors} tầng
                  </Text>
                </View>
                <Text style={ui.meta}>Bản nháp</Text>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Options({ app }) {
  const { panel, site, building, level, setPanel, change, items, dest, route, setFrom, go } = app;
  const titles = {
    sites: 'Đổi địa điểm',
    blocks: 'Chọn ' + site.unit,
    levels: 'Chọn tầng',
    origin: 'Điểm xuất phát',
    qr: 'Định vị bằng mã QR',
    steps: 'Các bước',
    missing: 'Chưa có lối đi phù hợp',
  };
  const close = () => setPanel(null);
  const candidates = items.filter((p) => p.uid !== dest?.uid);
  const rank = (p) =>
    Math.abs(p.level - level) * 20 +
    (['entrance', 'security', 'information', 'reception', 'checkin', 'elevator', 'coffee', 'gate'].indexOf(
      p.type,
    ) + 1 || 12);
  const sorted = candidates.sort((a, b) => rank(a) - rank(b));
  const picks = [];
  if (panel === 'origin' || panel === 'qr')
    for (const p of sorted) {
      if (picks.some((q) => q.type === p.type)) continue;
      if (dest && !planRoute(p, dest)) continue;
      picks.push(p);
      if (picks.length === 3) break;
    }
  const chooseStart = () => {
    app.setCategory(null);
    close();
    go('from');
  };
  return (
    <Sheet title={titles[panel]} onClose={close}>
      {panel === 'sites' &&
        venues.map((v) => (
          <Entry
            key={v.key}
            active={v === site}
            title={v.title}
            sub={v.kind}
            icon={v.icon}
            onPress={() => change(v, v === site ? building.code : v.buildings[0])}
          />
        ))}
      {panel === 'blocks' &&
        site.buildings.map((code) => (
          <Entry
            key={code}
            title={blocks[code]}
            sub={areas[code]}
            active={code === building.code}
            icon="building"
            onPress={() => change(site, code)}
          />
        ))}
      {panel === 'blocks' && (
        <Button style={{ marginTop: 16 }} secondary onPress={() => setPanel('sites')}>
          Đổi địa điểm
        </Button>
      )}
      {panel === 'levels' &&
        building.floors.map((f) => (
          <Entry
            key={f.id}
            title={floorName(f.level)}
            sub={f.name.split('·')[1]?.trim()}
            active={level === f.level}
            icon="layers"
            onPress={() => {
              app.setLevel(f.level);
              app.viewMap();
            }}
          />
        ))}
      {panel === 'qr' && picks.length > 0 && (
        <View style={{ gap: 14, paddingTop: 8 }}>
          <View style={{ alignSelf: 'center', backgroundColor: surface, borderRadius: 22, padding: 20 }}>
            <Icon name="qr" size={70} color={brand} />
          </View>
          <Text style={[ui.meta, { textAlign: 'center' }]}>
            Mô phỏng tại {picks[0].name}, {locationOf(picks[0])}
          </Text>
          <Button onPress={() => setFrom(picks[0])}>Quét thử</Button>
          <Button secondary onPress={chooseStart}>
            Chọn mốc khác
          </Button>
        </View>
      )}
      {panel === 'origin' && (
        <>
          {picks.map((p) => (
            <PlaceRow key={p.uid} point={p} onPress={() => setFrom(p)} />
          ))}
          <Entry title="Tìm mốc khác" icon="search" onPress={chooseStart} />
          <Button icon="qr" secondary style={{ marginTop: 14 }} onPress={() => setPanel('qr')}>
            Quét mã QR
          </Button>
        </>
      )}
      {(panel === 'missing' || (panel === 'qr' && !picks.length)) && (
        <View style={{ gap: 16 }}>
          <Text style={ui.text}>Thử chọn một mốc khác trên cùng tầng với điểm đến.</Text>
          <Button onPress={chooseStart}>Chọn lại điểm đi</Button>
        </View>
      )}
      {panel === 'steps' &&
        route.steps.map((s, i) => (
          <Entry
            key={i}
            title={s.text}
            icon={s.icon}
            sub={floorName(s.level) + (i && s.m ? ', ' + s.m + ' m' : '')}
            active={app.page === 'walk' && i === app.stepIndex}
            onPress={() => {
              app.setStepIndex(i);
              close();
              go('walk');
            }}
          />
        ))}
    </Sheet>
  );
}

const tabs = [
  ['world', 'map', 'Bản đồ'],
  ['home', 'compass', 'Khám phá'],
  ['saved', 'bookmark', 'Đã lưu'],
  ['manage', 'manage', 'Quản lý'],
];
export default function Explorer() {
  const safe = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [site, setSite] = useState(venues[0]),
    [code, setCode] = useState('T1'),
    [level, setLevel] = useState(1);
  const [page, go] = useState('world'),
    [me, setMe] = useState(null),
    [panel, setPanel] = useState(null),
    [category, setCategory] = useState(null);
  const [dest, setDest] = useState(null),
    [origin, setOrigin] = useState(null),
    [route, setRoute] = useState(null),
    [stepIndex, setStepIndex] = useState(0);
  // Điểm lưu sẵn để màn Đã lưu có dữ liệu khi thử.
  const [saved, setSaved] = useState(() =>
      ['Cửa 08', 'Soi chiếu an ninh']
        .map((n) => points.find((p) => p.building === 'T1' && p.name === n))
        .filter(Boolean),
    ),
    [drafts, setDrafts] = useState([]),
    [journeyDone, setJourneyDone] = useState([]),
    [journey, setJourney] = useState(null);
  const [previous, setPrevious] = useState('home'),
    [beforeSearch, setBeforeSearch] = useState('home'),
    [beforeFrom, setBeforeFrom] = useState('home');
  const building = buildingOf(code);
  const all = points.filter((p) => site.buildings.includes(p.building));
  const items = all.filter((p) => p.building === code);
  const quick = [...new Set([...site.quick, ...items.map((p) => p.cat)])]
    .filter((key) => key !== site.primary && items.some((p) => p.cat === key))
    .slice(0, 4);
  function home() {
    setDest(null);
    setPanel(null);
    setRoute(null);
    go('home');
  }
  function change(next, c) {
    setSite(next);
    setCode(c);
    setLevel(buildingOf(c).defaultLevel);
    setOrigin(null);
    setJourneyDone([]);
    setDest(null);
    setPanel(null);
    setRoute(null);
    // Chọn địa điểm từ bản đồ phố thì vào thẳng bản đồ trong nhà.
    go(page === 'world' || page === 'map' ? 'map' : 'home');
  }
  function viewMap() {
    setPanel(null);
    setDest(null);
    setRoute(null);
    go('map');
  }
  function visit(p) {
    if (p.uid === origin?.uid) setOrigin(null);
    if (page !== 'place') setPrevious(page);
    if (p.building !== code) {
      setOrigin(null);
      setSite(venues.find((v) => v.buildings.includes(p.building)));
      setCode(p.building);
    }
    setLevel(p.level);
    setDest(p);
    go('place');
  }
  function choose(key = null) {
    setQuery('');
    setCategory(key);
    setBeforeSearch(page);
    go('find');
  }
  function plan(from, to) {
    const result = planRoute(from, to);
    if (!result) {
      setPanel('missing');
      return;
    }
    setPanel(null);
    setOrigin(from);
    setDest(to);
    setLevel(from.level);
    setRoute(result);
    setStepIndex(0);
    go('route');
  }
  function setFrom(p) {
    if (dest) {
      plan(p, dest);
      return;
    }
    setOrigin(p);
    setLevel(p.level);
    viewMap();
  }
  function back() {
    if (panel) {
      setPanel(null);
      return;
    }
    if (page === 'walk') {
      setLevel(origin.level);
      go('route');
      return;
    }
    if (page === 'route') {
      setLevel(dest.level);
      setRoute(null);
      go('place');
      return;
    }
    if (page === 'place') {
      setDest(null);
      go(previous);
      return;
    }
    if (page === 'from') {
      go(beforeFrom);
      return;
    }
    if (page === 'find') {
      go(beforeSearch);
      return;
    }
    if (page === 'create') {
      go('manage');
      return;
    }
    if (page === 'journey') {
      home();
      return;
    }
    if (page === 'map') {
      go('world');
      return;
    }
    home();
  }
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 'world' && !panel) return false;
      back();
      return true;
    });
    return () => listener.remove();
  });
  const app = {
    query,
    setQuery,
    site,
    building,
    level,
    setLevel,
    items,
    all,
    quick,
    page,
    panel,
    setPanel,
    category,
    setCategory,
    choose,
    visit,
    back,
    home,
    change,
    viewMap,
    go: (next) => {
      if (next === 'from') {
        setQuery('');
        setBeforeFrom(page);
      }
      go(next);
    },
    saved,
    toggleSaved: (p) =>
      setSaved((old) =>
        old.some((q) => p.uid === q.uid) ? old.filter((q) => q.uid !== p.uid) : [p, ...old],
      ),
    drafts,
    setDrafts,
    journeyDone,
    setJourneyDone,
    me,
    setMe,
    enter: (v, c) => {
      setSite(v);
      setCode(c);
      setLevel(buildingOf(c).defaultLevel);
      if (v !== site) {
        setOrigin(null);
        setJourneyDone([]);
      }
      setDest(null);
      setPanel(null);
      setRoute(null);
      go('map');
    },
    journey,
    openJourney: (key) => {
      setJourney(key);
      go('journey');
    },
    origin,
    dest,
    route,
    stepIndex,
    setStepIndex,
    setFrom,
    begin: () => (origin && origin.uid !== dest.uid ? plan(origin, dest) : setPanel('origin')),
    swap: () => plan(dest, origin),
  };
  return (
    <View style={[ui.flex, { backgroundColor: '#E9EDF1' }]}>
      <StatusBar barStyle={page === 'home' ? 'light-content' : 'dark-content'} />
      <View
        style={[
          ui.flex,
          {
            width: '100%',
            alignSelf: 'center',
            maxWidth: 580,
            backgroundColor: '#fff',
            paddingTop: page === 'home' || page === 'world' ? 0 : safe.top,
            paddingBottom: safe.bottom,
          },
        ]}
      >
        {page === 'home' ? (
          <Home app={app} />
        ) : page === 'find' || page === 'from' ? (
          <Find app={app} originMode={page === 'from'} />
        ) : page === 'saved' ? (
          <>
            <Heading back={home}>Đã lưu</Heading>
            <ScrollView contentContainerStyle={ui.content}>
              {saved.length ? (
                saved.map((p) => <PlaceRow key={p.uid} point={p} onPress={() => visit(p)} />)
              ) : (
                <View style={{ alignItems: 'center', gap: 14, marginTop: 68 }}>
                  <Icon name="bookmark" size={40} color={brand} />
                  <Text style={ui.head}>Chưa có điểm đã lưu</Text>
                  <Text style={[ui.meta, { textAlign: 'center' }]}>
                    Chạm biểu tượng lưu khi xem một địa điểm.
                  </Text>
                  <Button secondary onPress={() => choose()}>
                    Tìm địa điểm
                  </Button>
                </View>
              )}
            </ScrollView>
          </>
        ) : page === 'world' ? (
          <World app={app} />
        ) : page === 'journey' ? (
          <Journey app={app} />
        ) : page === 'manage' || page === 'create' ? (
          <Manager key={page} app={app} />
        ) : (
          <MapPage app={app} />
        )}
        {(tabs.some((t) => t[0] === page) || page === 'map') && (
          <View
            style={{
              flexDirection: 'row',
              paddingVertical: 7,
              borderTopColor: border,
              borderTopWidth: StyleSheet.hairlineWidth,
              backgroundColor: 'white',
            }}
          >
            {tabs.map(([key, icon, title]) => {
              const on = key === page || (key === 'world' && page === 'map');
              return (
                <Tap
                  key={key}
                  selected={on}
                  style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 51 }}
                  onPress={() =>
                    key === 'home' ? home() : key === 'world' ? (setPanel(null), go('world')) : go(key)
                  }
                >
                  <Icon name={icon} color={on ? brand : muted} size={25} filled={on} />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: on ? '700' : '500',
                      color: on ? brand : muted,
                    }}
                  >
                    {title}
                  </Text>
                </Tap>
              );
            })}
          </View>
        )}
        {!!panel && <Options app={app} />}
      </View>
    </View>
  );
}

// Ô số tầng lớn trên thẻ đổi tầng: tầng đang đứng xám, tầng sắp tới xanh ngọc.
function FloorBox({ level, active = false }) {
  return (
    <View style={[styles.floorBox, active && { backgroundColor: brand, borderColor: brand }]}>
      <Text style={[styles.floorNum, active && { color: 'white' }, level === 0 && { fontSize: 15 }]}>
        {level === 0 ? 'Trệt' : level}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  floorBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: border,
    backgroundColor: surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floorNum: { fontSize: 24, fontWeight: '800', color: '#46576A' },
  floorTag: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 18,
    backgroundColor: 'white',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  floorTagNew: { backgroundColor: brand },
  view3d: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  view3dText: { fontSize: 15, fontWeight: '800', color: brand },
});
