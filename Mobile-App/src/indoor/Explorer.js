import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Share,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { surface, selected as activeSurface, venueColors } from './palette';
import { floorName } from './venue';
import Stack3D from './Stack3D';
import { planRoute, floorOf } from './route';
import { ui, brand, muted, border, Tap, Square, Button, Heading, Sheet, PlaceRow, Entry, Field } from './Kit';
import { fold, venues, groups, points, blocks, areas, locationOf, buildingOf, search } from './catalog';
import Home, { SearchBar, Shortcuts, Journeys } from './Home';
import Plan from './Plan';
import Journey from './Journey';
import World from './World';
import { campusFloor } from './campus';
import useWalk from './useWalk';
import * as Linking from 'expo-linking';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Scanner, Settings, Report } from './Extras';
import CameraGuide from './CameraGuide';
import { askMotion } from './sensors';
import { load, save, defaults } from './store';
import { LevelRail, RouteSegments } from './MapControls';

function Find({ app, originMode }) {
  const { site, items, visit, back, category, setFrom, all, origin, dest } = app;
  const query = app.query,
    setQuery = app.setQuery;
  const cat = category,
    setCat = app.setCategory;
  const world = !originMode && app.beforeSearch === 'world';
  const pool = world ? points : all;
  const filtered = originMode
    ? (site.ground ? all : items).filter((p) => p.uid !== dest?.uid)
    : cat
      ? pool.filter((p) => p.cat === cat)
      : pool;
  const q = fold(query.trim());
  const list = search(filtered, query);
  const menu = !originMode && !cat && !q;
  const sites = world ? venues.filter((v) => fold(v.title + ' ' + v.kind).includes(q)) : [];
  const matches =
    !originMode && !cat && q
      ? (world ? venues : [site]).flatMap((v) =>
          v.buildings.filter((c) => fold(blocks[c] + ' ' + areas[c]).includes(q)).map((c) => ({ v, c })),
        )
      : [];
  const results = (
    <>
      {sites.map((v) => (
        <Entry
          key={v.key}
          title={v.title}
          sub={v.kind}
          icon={v.icon}
          onPress={() => app.enter(v, v.buildings[0])}
        />
      ))}
      {matches.map(({ v, c }) => (
        <Entry
          key={c}
          title={blocks[c]}
          sub={v.title + ', ' + areas[c]}
          icon="building"
          onPress={() => app.openBuilding(v, c)}
        />
      ))}
    </>
  );
  return (
    <View style={ui.flex}>
      <Heading back={back}>{originMode ? 'Điểm xuất phát' : cat ? groups[cat][0] : 'Tìm địa điểm'}</Heading>
      <View style={{ marginHorizontal: 20, marginBottom: 10 }}>
        <Field
          query={query}
          setQuery={setQuery}
          hint={originMode ? 'Tên mốc gần bạn' : world ? 'Tìm địa điểm, tòa nhà, phòng' : site.hint}
        />
      </View>
      {menu ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content}>
          {world ? (
            results
          ) : (
            <>
              <Text style={[ui.meta, { marginTop: 8 }]}>{site.title}</Text>
              {[...new Set([site.primary, ...app.quick, ...all.map((p) => p.cat)])].map((key) => (
                <Entry key={key} icon={groups[key][1]} title={groups[key][0]} onPress={() => setCat(key)} />
              ))}
            </>
          )}
        </ScrollView>
      ) : (
        <FlatList
          key={cat || 'all'}
          data={list}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(p) => p.uid}
          contentContainerStyle={ui.content}
          ListHeaderComponent={results}
          ListEmptyComponent={
            sites.length || matches.length ? null : (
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
            )
          }
          renderItem={({ item }) => (
            <Entry
              title={item.name}
              icon={groups[item.cat][1]}
              active={originMode && origin?.uid === item.uid}
              sub={
                (world ? venues.find((v) => v.buildings.includes(item.building)).title + ', ' : '') +
                locationOf(item) +
                (item.area ? ', ' + item.area : '')
              }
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
    walk,
    begin,
    swap,
    go,
    home,
    quick,
  } = app;
  const moving = page === 'walk',
    routing = moving || page === 'route',
    detail = page === 'place';
  // Mô phỏng đi bộ: chấm tự đi theo tuyến. Thanh trên báo chỗ rẽ sắp tới và còn bao nhiêu mét.
  const current = moving ? walk.next || walk.step : null;
  // Đang đứng chờ ở thang, và mấy mét đầu sau khi ra khỏi thang ở tầng mới.
  const transfer = moving && walk.waiting ? walk.step.transfer : null;
  const arrived = moving && !!walk.leg.arrival && walk.d < 8;
  const compact = useWindowDimensions().width < 365;
  const campus = page === 'campus';
  // Đặt chỗ đứng bằng cách kéo bản đồ cho dấu ngắm trùng chỗ mình.
  const pinning = page === 'pin';
  const pin = useRef(null);
  const [stack, setStack] = useState(false);
  useEffect(() => {
    setStack(false);
  }, [route]);
  const segment = app.segment;
  const previewTransfer = page === 'route' && !Number.isInteger(segment);
  const leg = moving
    ? walk.leg
    : routing
      ? route.legs[Math.floor(segment)]
      : null;
  const floor = campus ? campusFloor : leg?.floor || floorOf(building.code, level);
  const outdoor = !!floor.outdoor;
  const visibleLevel = floor.level;
  const inFloor = (p) => p?.building === floor.building && p?.level === visibleLevel;
  const selected = outdoor ? leg?.to : leg?.exit || (dest && inFloor(dest) && page !== 'map' ? dest : null);
  const hasSaved = saved.some((p) => p.uid === dest?.uid);
  const visible = app.all.filter(inFloor);
  const neighbors = useMemo(
    () =>
      outdoor || page === 'map'
        ? site.buildings
            .filter((c) => outdoor || c !== building.code)
            .map((c) => {
              const b = buildingOf(c);
              return { code: c, name: blocks[c], floor: floorOf(c, b.defaultLevel) || b.floors[0] };
            })
        : null,
    [page, outdoor, site, building.code],
  );
  const currentBuilding = outdoor ? null : buildingOf(floor.building);
  const legs = routing && !outdoor ? route.legs.filter((l) => l.floor.building === floor.building) : [];
  const canStack =
    !outdoor &&
    currentBuilding.floors.length > 1 &&
    (page === 'map' || (page === 'route' && legs.length > 1));
  const show3D = canStack && (stack || previewTransfer);
  const rail = !outdoor && (page === 'map' || detail || pinning) && building.floors.length > 1 && !show3D;
  const pick = (lv, stayIn3D = false) => {
    if (routing) {
      const i = route.legs.findIndex((l) => l.floor.building === floor.building && l.floor.level === lv);
      if (i >= 0) app.setSegment(i);
    } else app.setLevel(lv);
    setStack(stayIn3D);
  };
  const title = moving && outdoor
    ? 'Khuôn viên'
    : [route?.campus && blocks[floor.building], floorName(visibleLevel)].filter(Boolean).join(', ');
  return (
    <View style={ui.flex}>
      {moving ? (
        <View style={[ui.row, { padding: 18, backgroundColor: brand, gap: 14 }]}>
          <Icon name={walk.done ? 'check' : current.icon} color="white" size={33} />
          <Text style={[ui.head, ui.flex, { color: 'white' }]} numberOfLines={2}>
            {walk.done ? 'Đã tới ' + dest.name : current.text}
          </Text>
          {!!walk.next && <Text style={styles.ahead}>{Math.max(1, Math.round(walk.toNext))} m</Text>}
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
                {route.campus && dest.type !== 'entrance' ? blocks[dest.building] + ', ' : ''}
                {dest.name}
              </Text>
            </View>
          </View>
          <Square name="arrow-up-down" label="Đảo chiều" onPress={swap} />
        </View>
      ) : pinning ? (
        <Heading back={back}>
          Bạn đang ở đâu?
        </Heading>
      ) : (
        <View style={[ui.row, { paddingHorizontal: 10, minHeight: 68, gap: 6 }]}>
          <Square name="arrow-left" label="Quay lại" onPress={back} />
          <Tap
            style={ui.flex}
            label={campus ? 'Đổi địa điểm' : 'Chọn tòa nhà'}
            onPress={() => setPanel(campus || site.buildings.length === 1 ? 'sites' : 'blocks')}
          >
            <View style={[ui.row, { gap: 4 }]}>
              <Text style={[ui.head, { flexShrink: 1 }]} numberOfLines={1}>
                {campus ? site.title : blocks[building.code]}
              </Text>
              <Icon name="down" size={16} color={muted} />
            </View>
            <Text style={ui.meta} numberOfLines={1}>
              {campus ? site.buildings.length + ' tòa nhà' : site.title}
            </Text>
          </Tap>
          {campus ? (
            <Tap
              label="Danh sách tòa nhà"
              onPress={() => setPanel('blocks')}
              style={[ui.row, { gap: 6, minHeight: 44, paddingHorizontal: 10 }]}
            >
              <Icon name="manage" color={brand} size={21} />
              <Text style={ui.action}>Danh sách</Text>
            </Tap>
          ) : (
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
          )}
        </View>
      )}
      {page === 'route' && route.legs.length > 1 && (
        <RouteSegments
          route={route}
          index={segment}
          onPick={(i) => {
            setStack(show3D && route.legs[Math.floor(i)]?.floor.building === floor.building);
            app.setSegment(i);
          }}
        />
      )}
      <View style={ui.flex}>
        {show3D ? (
          <Stack3D
            building={currentBuilding}
            level={visibleLevel}
            route={routing ? { legs } : null}
            key={currentBuilding.code}
            onFocus={(lv) => pick(lv, true)}
          />
        ) : (
          <Plan
            key={[floor.building, page, routing ? floor.id : '', detail ? dest.uid : ''].join('/')}
            floor={floor}
            items={visible}
            selected={selected}
            origin={outdoor ? leg?.from : leg?.entry || (origin && inFloor(origin) ? origin : null)}
            track={leg?.pts}
            transfer={leg?.lift || leg?.arrival || null}
            user={moving ? walk.here : undefined}
            trail={moving ? walk.trail : undefined}
            pin={pinning ? pin : undefined}
            onSelect={(p) => (pinning ? app.setFrom(p) : routing ? setPanel('steps') : visit(p))}
            neighbors={neighbors}
            title={blocks[building.code]}
            ground={site.ground}
            rail={rail}
            onCampus={site.ground && page === 'map' ? app.overview : undefined}
            onBuilding={routing || pinning ? undefined : (c) => app.openBuilding(site, c)}
          />
        )}
        {rail && <LevelRail building={building} level={level} pick={pick} />}
        {canStack && (
          <Tap
            label={show3D ? 'Xem mặt bằng' : 'Xem các tầng 3D'}
            onPress={() => {
              if (previewTransfer) app.setSegment(Math.floor(segment));
              setStack(!show3D);
            }}
            style={[styles.view3d, show3D && { backgroundColor: brand }]}
          >
            <Text style={[styles.view3dText, show3D && { color: 'white' }]}>{show3D ? '2D' : '3D'}</Text>
          </Tap>
        )}
        {moving && !outdoor && route.legs.length > 1 && (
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
          {
            borderTopLeftRadius: 0,
            borderTopRightRadius: 0,
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: 12,
            gap: 12,
          },
        ]}
      >
        {pinning ? (
          <Button
            icon="locate"
            onPress={() =>
              pin.current &&
              app.setFrom({
                uid: 'pin',
                name: 'Vị trí đã chọn',
                cat: 'service',
                type: 'pin',
                building: building.code,
                level,
                x: pin.current.x,
                y: pin.current.y,
              })
            }
          >
            Đặt vị trí ở đây
          </Button>
        ) : page === 'map' || campus ? (
          <>
            <SearchBar site={site} openSearch={() => choose()} qr={() => app.go('scan')} />
            {!show3D && (
              <Shortcuts
                items={[site.primary, ...(campus ? site.quick : quick)].slice(0, 4)}
                choose={choose}
                legend
              />
            )}
          </>
        ) : detail ? (
          <>
            <View style={ui.row}>
              <View style={ui.flex}>
                <Text style={ui.title}>{dest.name}</Text>
                <Text style={ui.meta}>
                  {compact
                    ? locationOf(dest)
                    : [locationOf(dest), dest.area || groups[dest.cat][0]].join(', ')}
                </Text>
              </View>
              <Square
                name="bookmark"
                label={hasSaved ? 'Bỏ lưu' : 'Lưu địa điểm'}
                color={brand}
                filled={hasSaved}
                onPress={() => toggleSaved(dest)}
              />
              {level !== dest.level ? (
                <Tap onPress={() => pick(dest.level)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <Text style={ui.action}>{floorName(dest.level)}</Text>
                </Tap>
              ) : (
                <Square
                  name="map"
                  label="Xem toàn bộ tầng"
                  style={{ backgroundColor: surface }}
                  onPress={app.viewMap}
                />
              )}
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
              <Button secondary onPress={() => setPanel('end')}>
                Dừng
              </Button>
              <Button style={ui.flex} icon="check" onPress={walk.confirm}>
                Đã tới {floorName(transfer.to)}
              </Button>
            </View>
          </>
        ) : moving && walk.done ? (
          <>
            <View style={ui.between}>
              <Text style={[ui.title, ui.flex]} numberOfLines={1}>
                {dest.name}
              </Text>
              <Text style={ui.meta}>
                {Math.round(walk.total)} m, {clock(walk.seconds)}
              </Text>
            </View>
            <View style={ui.row}>
              <Button secondary onPress={walk.restart}>
                Đi lại
              </Button>
              {app.run?.uid === dest.uid ? (
                <Button style={ui.flex} icon="check" onPress={app.finishStep}>
                  Đã xong bước này
                </Button>
              ) : (
                <Button style={ui.flex} icon="check" onPress={home}>
                  Xong
                </Button>
              )}
            </View>
          </>
        ) : moving ? (
          <>
            <View style={ui.between}>
              <Text style={[ui.title, ui.flex]} numberOfLines={1}>
                Còn {Math.max(1, Math.ceil((route.minutes * (walk.total - walk.walked)) / walk.total))} phút
              </Text>
              <Text style={ui.meta}>
                {Math.round(walk.walked)} / {Math.round(walk.total)} m
              </Text>
              <Tap onPress={() => setPanel('more')} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={ui.action}>Thêm</Text>
              </Tap>
            </View>
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${(walk.walked / walk.total) * 100}%` }]} />
            </View>
            {walk.mode === 'steps' ? (
              <>
                <Tracking walk={walk} />
                <View style={ui.row}>
                  <Button secondary onPress={() => setPanel('end')}>
                    Dừng
                  </Button>
                  <Button style={ui.flex} icon="camera" onPress={() => go('camera')}>
                    Camera chỉ hướng
                  </Button>
                  <Square
                    name="locate"
                    label="Đặt lại vị trí về chấm trên tuyến"
                    color={brand}
                    style={{ backgroundColor: activeSurface, width: 52, height: 52 }}
                    onPress={walk.recenter}
                  />
                </View>
              </>
            ) : (
              <View style={ui.row}>
                <Button secondary onPress={() => setPanel('end')}>
                  Dừng
                </Button>
                <Button style={ui.flex} onPress={walk.toggle}>
                  {walk.playing ? 'Tạm dừng' : 'Đi tiếp'}
                </Button>
                <Button secondary onPress={walk.faster}>
                  {walk.rate}×
                </Button>
              </View>
            )}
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
            {previewTransfer && (
              <Text style={ui.meta}>
                {
                  route.steps.find(
                    (st) => st.transfer && st.building === floor.building && st.level === visibleLevel,
                  )?.text
                }
              </Text>
            )}
            <View style={ui.row}>
              <Square name="share" label="Chia sẻ tuyến" color={brand} style={{ backgroundColor: activeSurface, width: 52, height: 52 }} onPress={app.share} />
              <Button
                icon="navigation"
                style={ui.flex}
                onPress={async () => {
                  await askMotion();
                  walk.restart();
                  walk.setMode('steps');
                  go('walk');
                }}
              >
                Bắt đầu đi
              </Button>
              <Button
                secondary
                onPress={() => {
                  walk.restart();
                  walk.setMode('sim');
                  go('walk');
                }}
              >
                Mô phỏng
              </Button>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function Options({ app }) {
  const { panel, site, building, level, setPanel, change, items, dest, route, setFrom, go } = app;
  const titles = {
    sites: 'Đổi địa điểm',
    blocks: 'Chọn ' + site.unit,
    levels: 'Chọn tầng',
    origin: 'Điểm xuất phát',
    here: 'Bạn đang ở đây',
    more: 'Thêm',
    end: 'Kết thúc chỉ đường?',
    steps: 'Các bước',
    missing: 'Chưa có lối đi phù hợp',
  };
  const close = () => setPanel(null);
  const candidates = items.filter((p) => p.uid !== dest?.uid);
  const rank = (p) =>
    (p.type === 'entrance' && site.ground ? -500 : 0) +
    Math.abs(p.level - level) * 20 +
    (['entrance', 'security', 'information', 'reception', 'checkin', 'elevator', 'coffee', 'gate'].indexOf(
      p.type,
    ) + 1 || 12);
  const sorted = candidates.sort((a, b) => rank(a) - rank(b));
  const picks = [];
  if (panel === 'origin')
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
            onPress={() =>
              app.page === 'campus'
                ? app.enter(v, v.buildings[0])
                : change(v, v === site ? building.code : v.buildings[0])
            }
          />
        ))}
      {panel === 'blocks' &&
        site.buildings.map((code) => (
          <Entry
            key={code}
            title={blocks[code]}
            sub={areas[code]}
            active={app.page !== 'campus' && code === building.code}
            icon="building"
            onPress={() => (app.page === 'home' ? change(site, code) : app.openBuilding(site, code))}
          />
        ))}
      {panel === 'blocks' && (
        <Button style={{ marginTop: 16 }} secondary onPress={() => setPanel('sites')}>
          Đổi địa điểm
        </Button>
      )}
      {panel === 'levels' && building.floors.length > 5 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingTop: 8 }}>
          {building.floors.map((f) => (
            <View key={f.id} style={{ width: '25%', padding: 4 }}>
              <Tap
                label={floorName(f.level)}
                selected={level === f.level}
                onPress={() => {
                  app.setLevel(f.level);
                  close();
                }}
                style={{
                  height: 52,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 12,
                  backgroundColor: level === f.level ? brand : surface,
                }}
              >
                <Text style={[ui.head, level === f.level && { color: 'white' }]}>{f.level || 'Trệt'}</Text>
              </Tap>
            </View>
          ))}
        </View>
      )}
      {panel === 'levels' &&
        building.floors.length <= 5 &&
        building.floors.map((f) => (
          <Entry
            key={f.id}
            title={floorName(f.level)}
            sub={f.name.split('·')[1]?.trim()}
            active={level === f.level}
            icon="layers"
            onPress={() => {
              app.setLevel(f.level);
              close();
            }}
          />
        ))}
      {panel === 'origin' && (
        <>
          <Entry title="Quét mã QR trên tem" icon="qr" onPress={() => go('scan')} />
          <Entry title="Chọn trên bản đồ" icon="locate" onPress={() => go('pin')} />
          {picks.map((p) => (
            <PlaceRow key={p.uid} point={p} onPress={() => setFrom(p)} />
          ))}
          <Entry
            title="Tìm mốc khác"
            icon="search"
            sub={site.ground ? 'Tất cả các tòa trong trường' : undefined}
            onPress={chooseStart}
          />
        </>
      )}
      {panel === 'here' && !!app.origin && (
        <View style={{ gap: 12 }}>
          <PlaceRow point={app.origin} onPress={close} />
          <Button
            icon="search"
            onPress={() => {
              close();
              app.choose();
            }}
          >
            Tìm nơi cần đến
          </Button>
        </View>
      )}
      {panel === 'more' && (
        <>
          <Entry title="Các bước" icon="list-checks" onPress={() => setPanel('steps')} />
          <Entry title="Camera chỉ hướng" icon="camera" onPress={() => go('camera')} />
          <Entry
            title={app.walk.mode === 'steps' ? 'Chuyển sang mô phỏng' : 'Đi theo bước chân thật'}
            sub={app.walk.mode === 'steps' ? 'Chấm tự đi dọc tuyến' : 'Đếm bước, la bàn và bộ lọc hạt'}
            icon={app.walk.mode === 'steps' ? 'navigation' : 'locate'}
            onPress={async () => {
              if (app.walk.mode !== 'steps') await askMotion();
              app.walk.setMode(app.walk.mode === 'steps' ? 'sim' : 'steps');
              setPanel(null);
            }}
          />
          <Entry title="Chia sẻ tuyến" icon="share" onPress={app.share} />
          <Entry title="Báo sai đường" icon="warning" onPress={() => go('report')} />
          <Entry title="Cài đặt chỉ đường" icon="settings" onPress={() => go('settings')} />
          <Button secondary style={{ marginTop: 14 }} onPress={() => setPanel('end')}>
            Kết thúc chỉ đường
          </Button>
        </>
      )}
      {panel === 'end' && (
        <View style={[ui.row, { paddingTop: 10 }]}>
          <Button secondary style={ui.flex} onPress={close}>
            Đi tiếp
          </Button>
          <Button
            style={ui.flex}
            onPress={() => {
              close();
              app.endWalk();
            }}
          >
            Kết thúc
          </Button>
        </View>
      )}
      {panel === 'missing' && (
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
            sub={
              s.outdoor
                ? 'Khuôn viên'
                : (route.campus ? blocks[s.building] + ', ' : '') +
                  floorName(s.level) +
                  (i && s.m ? ', ' + s.m + ' m' : '')
            }
            active={app.page === 'walk' && i === app.walk.index}
            onPress={() => {
              app.walk.jump(i);
              close();
              go('walk');
            }}
          />
        ))}
    </Sheet>
  );
}

const side = ['from', 'scan', 'pin', 'report', 'settings'];
const tabs = [
  ['world', 'map', 'Bản đồ'],
  ['home', 'compass', 'Khám phá'],
  ['journeys', 'list-checks', 'Thủ tục'],
  ['saved', 'bookmark', 'Đã lưu'],
  ['settings', 'settings', 'Cài đặt'],
];
export default function Explorer() {
  const safe = useSafeAreaInsets();
  const worldView = React.useRef(null);
  const [segment, setSegment] = useState(0);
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
    [route, setRoute] = useState(null);
  // Màn camera dùng chung tiến độ đang đi; camera cần la bàn cả khi mô phỏng.
  const walk = useWalk(route, (page === 'walk' || page === 'camera') && !panel, page === 'camera');
  // Điểm đã lưu và cài đặt nằm trên máy, mở lại app vẫn còn.
  const [saved, setSaved] = useState([]),
    [settings, setSettings] = useState(defaults),
    [ready, setReady] = useState(false),
    [notice, setNotice] = useState(null),
    [journeyDone, setJourneyDone] = useState([]),
    [journeyAnswers, setJourneyAnswers] = useState({}),
    [journeyPicks, setJourneyPicks] = useState({}),
    // Bước quy trình đang được dẫn đường tới: { step, uid }.
    [run, setRun] = useState(null),
    [beforeJourney, setBeforeJourney] = useState('home'),
    [journey, setJourney] = useState(null);
  const [previous, setPrevious] = useState('home'),
    [beforeSearch, setBeforeSearch] = useState('home'),
    [beforeFrom, setBeforeFrom] = useState('home');
  useEffect(() => {
    Promise.all([load('saved', []), load('settings', defaults), load('journeys', {})]).then(([ids, opts, j]) => {
      setJourneyDone(j.done || []);
      setJourneyAnswers(j.answers || {});
      setJourneyPicks(j.picks || {});
      setSaved(ids.map((id) => points.find((p) => p.uid === id)).filter(Boolean));
      setSettings({ ...defaults, ...opts });
      setReady(true);
    });
  }, []);
  useEffect(() => {
    if (ready) save('saved', saved.map((p) => p.uid));
  }, [ready, saved]);
  useEffect(() => {
    if (ready) save('settings', settings);
  }, [ready, settings]);
  useEffect(() => {
    if (ready) save('journeys', { done: journeyDone, answers: journeyAnswers, picks: journeyPicks });
  }, [ready, journeyDone, journeyAnswers, journeyPicks]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  // Đang đi: sang chỗ rẽ mới, tới thang, tới nơi thì rung và đọc chỉ dẫn (theo Cài đặt).
  const cue = page !== 'walk' && page !== 'camera' ? null : walk.done ? 'Đã tới ' + dest.name : walk.waiting ? walk.step.text : walk.next?.text;
  useEffect(() => {
    if (!cue) return;
    if (settings.haptics && Platform.OS !== 'web')
      Haptics.notificationAsync(
        walk.done ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      ).catch(() => {});
    if (settings.voice) {
      Speech.stop();
      Speech.speak(cue, { language: 'vi-VN' });
    }
    // chỉ báo khi câu chỉ dẫn đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cue]);
  // Mở từ liên kết tuyến được chia sẻ: ?to=<mã điểm đến>&from=<mã điểm đi>.
  const link = Linking.useURL();
  const opened = useRef(null);
  useEffect(() => {
    if (!link || opened.current === link) return;
    opened.current = link;
    const q = Linking.parse(link).queryParams || {};
    const to = points.find((p) => p.uid === q.to),
      from = points.find((p) => p.uid === q.from);
    if (!to) return;
    if (from && planRoute(from, to)) plan(from, to);
    else visit(to);
    setNotice('Đã mở tuyến được chia sẻ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link]);
  const building = buildingOf(code);
  const all = points.filter((p) => site.buildings.includes(p.building));
  const items = all.filter((p) => p.building === code);
  const quick = [...new Set([...site.quick, ...items.map((p) => p.cat)])]
    .filter((key) => key !== site.primary && items.some((p) => p.cat === key))
    .slice(0, 4);
  function home() {
    setRun(null);
    setDest(null);
    setPanel(null);
    setRoute(null);
    go('home');
  }
  function change(next, c) {
    setSite(next);
    setCode(c);
    setLevel(buildingOf(c).defaultLevel);
    if (next !== site || !site.ground) setOrigin(null);
    setDest(null);
    setPanel(null);
    setRoute(null);
    // Chọn địa điểm từ bản đồ phố thì vào thẳng bản đồ trong nhà.
    // Đổi địa điểm ở tab Thủ tục thì ở lại tab đó.
    go(page === 'journeys' ? 'journeys' : page === 'world' || page === 'map' ? 'map' : 'home');
  }
  function overview() {
    setPanel(null);
    setDest(null);
    setRoute(null);
    go('campus');
  }
  function openBuilding(v, c) {
    change(v, c);
    go('map');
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
      if (!site.ground || !site.buildings.includes(p.building)) setOrigin(null);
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
    const result = (settings.liftOnly && planRoute(from, to, { liftOnly: true })) || planRoute(from, to);
    if (!result) {
      setPanel('missing');
      return;
    }
    setPanel(null);
    setSite(venues.find((v) => v.buildings.includes(to.building)));
    setOrigin(from);
    setCode(to.building);
    setDest(to);
    setLevel(to.level);
    setSegment(0);
    setRoute(result);
    go('route');
  }
  function setFrom(p) {
    if (dest) {
      plan(p, dest);
      return;
    }
    setOrigin(p);
    setCode(p.building);
    setLevel(p.level);
    viewMap();
  }
  // Vừa xác định được chỗ đứng (quét tem, nhập mã): có điểm đến thì vẽ tuyến luôn, chưa có thì báo "Bạn đang ở đây".
  function arrive(p) {
    const v = venues.find((x) => x.buildings.includes(p.building));
    if (dest && v === site && p.uid !== dest.uid) return plan(p, dest);
    setSite(v);
    setCode(p.building);
    setLevel(p.level);
    setOrigin(p);
    setDest(null);
    setRoute(null);
    go('map');
    setPanel('here');
  }
  function endWalk() {
    Speech.stop();
    setPanel(null);
    setSegment(Math.min(walk.legIndex, route.legs.length - 1));
    setLevel(origin.level);
    go('route');
  }
  async function share() {
    setPanel(null);
    const url = Linking.createURL('/', {
      queryParams: { to: dest.uid, ...(origin && origin.uid !== 'pin' ? { from: origin.uid } : {}) },
    });
    const message = `Đường tới ${dest.name}, ${locationOf(dest)}, ${site.title}: ${url}`;
    try {
      if (Platform.OS === 'web' && !globalThis.navigator?.share) {
        await globalThis.navigator.clipboard.writeText(message);
        setNotice('Đã sao chép liên kết');
      } else await Share.share({ message });
    } catch {
      // Trên máy là khách huỷ chia sẻ; trên web là trình duyệt chặn bộ nhớ tạm.
      if (Platform.OS === 'web') setNotice('Trình duyệt chặn sao chép liên kết');
    }
  }
  function back() {
    if (panel) {
      setPanel(null);
      return;
    }
    if (page === 'scan' || page === 'pin' || page === 'report') {
      go(beforeFrom);
      return;
    }
    if (page === 'settings' && beforeFrom === 'walk' && route) {
      go('walk');
      return;
    }
    if (page === 'camera') {
      go('walk');
      return;
    }
    if (page === 'walk') {
      if (walk.done) endWalk();
      else setPanel('end');
      return;
    }
    if (page === 'route') {
      setCode(dest.building);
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
    if (page === 'journey') {
      go(beforeJourney);
      return;
    }
    if (page === 'map' && site.ground) return overview();
    if (page === 'map' || page === 'campus') {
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
    overview,
    openBuilding,
    beforeSearch,
    worldView,
    segment,
    setSegment,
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
      if (next === 'from') setQuery('');
      // Nhớ màn gốc để quay lại; đi qua lại giữa các màn chọn chỗ đứng thì giữ màn gốc cũ.
      if (side.includes(next) && !side.includes(page)) setBeforeFrom(page);
      setPanel(null);
      go(next);
    },
    saved,
    toggleSaved: (p) =>
      setSaved((old) =>
        old.some((q) => p.uid === q.uid) ? old.filter((q) => q.uid !== p.uid) : [p, ...old],
      ),
    clearSaved: () => setSaved([]),
    settings,
    setSettings,
    notify: setNotice,
    arrive,
    share,
    endWalk,
    journeyDone,
    setJourneyDone,
    me,
    setMe,
    enter: (v, c) => {
      setSite(v);
      setCode(c);
      setLevel(buildingOf(c).defaultLevel);
      if (v !== site || c !== code) setOrigin(null);
      setDest(null);
      setPanel(null);
      setRoute(null);
      go(v.ground ? 'campus' : 'map');
    },
    journey,
    journeyAnswers,
    journeyPicks,
    run,
    answerJourney: (key, value) => setJourneyAnswers((old) => ({ ...old, [key]: value })),
    pickPlace: (step, uid) => setJourneyPicks((old) => ({ ...old, [step]: uid })),
    openJourney: (key, v = site) => {
      if (v !== site) {
        setSite(v);
        setCode(v.buildings[0]);
        setLevel(buildingOf(v.buildings[0]).defaultLevel);
        setOrigin(null);
        setDest(null);
        setRoute(null);
      }
      if (page !== 'journey') setBeforeJourney(page);
      setJourney(key);
      go('journey');
    },
    // Dẫn tới nơi làm một bước: đã biết chỗ đứng thì vẽ tuyến luôn, chưa thì hỏi điểm xuất phát.
    guide: (p, step) => {
      setRun({ step, uid: p.uid });
      if (origin && origin.uid !== p.uid && site.buildings.includes(origin.building) && planRoute(origin, p))
        return plan(origin, p);
      visit(p);
      setPanel('origin');
    },
    // Tới nơi rồi bấm "Đã xong bước này": đánh dấu, đứng tại đó, quay lại quy trình để sang bước kế.
    finishStep: () => {
      setJourneyDone((old) => (old.includes(run.step) ? old : [...old, run.step]));
      setOrigin(dest);
      setRun(null);
      setDest(null);
      setRoute(null);
      setPanel(null);
      go('journey');
    },
    origin,
    dest,
    route,
    walk,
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
        ) : page === 'journeys' ? (
          <>
            {/* Thủ tục của địa điểm đang chọn; đổi địa điểm ngay trên tiêu đề */}
            <Heading
              right={
                <Tap
                  label="Đổi địa điểm"
                  onPress={() => setPanel('sites')}
                  style={[ui.row, { gap: 4, minHeight: 44, paddingHorizontal: 10, maxWidth: 210 }]}
                >
                  <Text style={[ui.action, { flexShrink: 1 }]} numberOfLines={1}>
                    {site.title}
                  </Text>
                  <Icon name="down" color={brand} size={15} />
                </Tap>
              }
            >
              Thủ tục
            </Heading>
            <ScrollView contentContainerStyle={[ui.content, { gap: 10 }]}>
              <Journeys site={site} done={journeyDone} open={app.openJourney} answers={journeyAnswers} />
            </ScrollView>
          </>
        ) : page === 'world' ? (
          <World app={app} />
        ) : page === 'journey' ? (
          <Journey app={app} />
        ) : page === 'scan' ? (
          <Scanner app={app} />
        ) : page === 'settings' ? (
          <Settings app={app} />
        ) : page === 'report' ? (
          <Report app={app} />
        ) : page === 'camera' ? (
          <CameraGuide app={app} />
        ) : (
          <MapPage key={page + code} app={app} />
        )}
        {(tabs.some((t) => t[0] === page) || page === 'map' || page === 'campus') && (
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
              const on = key === page || (key === 'world' && (page === 'map' || page === 'campus'));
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
        {!!notice && (
          <View pointerEvents="none" style={styles.notice}>
            <Icon name="check" color="#fff" size={18} weight="bold" />
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

// Ô số tầng lớn trên thẻ đổi tầng: tầng đang đứng xám, tầng sắp tới xanh ngọc.
// Dòng trạng thái khi đi theo bước chân: cảm biến có chạy không, đã đếm bao nhiêu bước, sai số bao nhiêu.
function Tracking({ walk }) {
  const text =
    walk.sensors === 'none'
      ? 'Máy này không đọc được cảm biến bước chân. Mở bằng Expo Go trên điện thoại, hoặc chọn Thêm, Chuyển sang mô phỏng.'
      : walk.sensors !== 'ok'
        ? 'Đang mở cảm biến bước chân'
        : !walk.fix?.steps
          ? 'Cầm máy trước ngực và bắt đầu đi'
          : `Theo bước chân: ${walk.fix.steps} bước, sai số khoảng ${Math.max(1, Math.round(walk.fix.spread))} m` +
            (walk.heading == null ? ', chưa có la bàn' : '');
  return (
    <View style={[ui.row, { gap: 8 }]}>
      <Icon name={walk.sensors === 'none' ? 'warning' : 'locate'} size={18} color={walk.sensors === 'none' ? '#B3261E' : brand} />
      <Text style={[ui.meta, ui.flex]}>{text}</Text>
    </View>
  );
}

function FloorBox({ level, active = false }) {
  return (
    <View style={[styles.floorBox, active && { backgroundColor: brand, borderColor: brand }]}>
      <Text style={[styles.floorNum, active && { color: 'white' }, level === 0 && { fontSize: 15 }]}>
        {level === 0 ? 'Trệt' : level}
      </Text>
    </View>
  );
}

const clock = (seconds) =>
  seconds < 60 ? Math.round(seconds) + ' giây' : Math.floor(seconds / 60) + ' phút ' + Math.round(seconds % 60) + ' giây';

const styles = StyleSheet.create({
  notice: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 110,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 21,
    backgroundColor: '#12303A',
  },
  noticeText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  ahead: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: 'white', letterSpacing: -0.5 },
  bar: { height: 6, borderRadius: 3, backgroundColor: border, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3, backgroundColor: brand },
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
