// Camera chỉ hướng (use case "Chỉ hướng bằng camera", mở rộng của Chỉ đường): nền là camera sau,
// mũi tên "nằm trên sàn" chỉ hướng đoạn tuyến phía trước so với hướng máy (la bàn).
// Dùng chung trạng thái đang đi với bản đồ (useWalk), nên chuyển qua lại không mất tiến độ.
import React, { useRef } from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import Icon from './Icon';
import { ui, brand, Button } from './Kit';
import { floorName } from './venue';

const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

export default function CameraGuide({ app }) {
  const { walk, dest } = app;
  const [permission, ask] = useCameraPermissions();
  const blocked = permission && !permission.granted && !permission.canAskAgain;
  const current = walk.next || walk.step;
  const transfer = walk.waiting ? walk.step?.transfer : null;
  // Hướng của tuyến (độ từ Bắc) trừ hướng máy đang chĩa = mũi tên phải xoay bao nhiêu.
  const bearing = (walk.pathAngle ?? 0) + 90;
  const target = walk.heading == null ? null : wrap(bearing - walk.heading);
  // La bàn rung vài độ mỗi lần đọc: cho mũi tên đuổi theo từ từ để khỏi giật.
  const shown = useRef(null);
  if (target == null) shown.current = null;
  else shown.current = shown.current == null ? target : wrap(shown.current + wrap(target - shown.current) * 0.3);
  const turn = shown.current;
  const hint = walk.done
    ? 'Đã tới ' + dest.name
    : transfer
      ? `Đi thang tới ${floorName(transfer.to)}`
      : turn == null
        ? 'Đang chờ la bàn. Xoay máy hình số 8 vài lần nếu chờ lâu.'
        : Math.abs(turn) > 120
          ? 'Quay người lại'
          : 'Giơ máy thẳng, camera hướng về phía trước';
  return (
    <View style={ui.flex}>
      <View style={[ui.row, { padding: 18, backgroundColor: brand, gap: 14 }]}>
        <Icon name={walk.done ? 'check' : current?.icon || 'arrow-up'} color="white" size={33} />
        <Text style={[ui.head, ui.flex, { color: 'white' }]} numberOfLines={2}>
          {walk.done ? 'Đã tới ' + dest.name : transfer ? walk.step.text : current?.text}
        </Text>
        {!!walk.next && !transfer && <Text style={styles.ahead}>{Math.max(1, Math.round(walk.toNext))} m</Text>}
      </View>
      <View style={styles.stage}>
        {permission?.granted ? (
          <>
            <CameraView style={StyleSheet.absoluteFill} facing="back" />
            {!walk.done && !transfer && (
              // Vẽ phẳng rồi ép dẹt theo chiều dọc cho giống nằm trên sàn. Không dùng rotateX:
              // trên iPhone lớp xoay 3D chui ra sau lớp camera và bị cắt mất nửa mũi tên.
              <View pointerEvents="none" style={[styles.arrow, { opacity: turn == null ? 0.35 : 1 }]}>
                <Svg width={320} height={240} viewBox="-160 -120 320 240">
                  <G transform="scale(1 0.55)">
                    <Ellipse cx={0} cy={8} rx={120} ry={120} fill="#000" opacity={0.18} />
                    <G transform={`rotate(${turn ?? 0})`}>
                      <Path
                        d="M0 -112 L84 -8 L34 -8 L34 104 L-34 104 L-34 -8 L-84 -8 Z"
                        fill={brand}
                        stroke="#fff"
                        strokeWidth={9}
                        strokeLinejoin="round"
                      />
                    </G>
                  </G>
                </Svg>
              </View>
            )}
            <View pointerEvents="none" style={styles.hint}>
              <Text style={styles.hintText}>{hint}</Text>
            </View>
          </>
        ) : (
          <View style={{ alignItems: 'center', gap: 14, padding: 24 }}>
            <Icon name="camera" size={44} color="#fff" />
            <Text style={[ui.label, { color: '#fff', textAlign: 'center' }]}>
              {!permission ? 'Đang mở camera' : blocked ? 'Camera đang bị tắt cho ứng dụng' : 'Cần camera để chỉ hướng'}
            </Text>
            {permission && (
              <Button onPress={blocked ? () => Linking.openSettings() : ask}>
                {blocked ? 'Mở Cài đặt máy' : 'Cho phép camera'}
              </Button>
            )}
          </View>
        )}
      </View>
      <View style={[ui.row, { padding: 16, gap: 10 }]}>
        <Button secondary icon="map" style={ui.flex} onPress={() => app.go('walk')}>
          Về bản đồ
        </Button>
        {transfer && (
          <Button style={ui.flex} icon="check" onPress={walk.confirm}>
            Đã tới {floorName(transfer.to)}
          </Button>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: '#10181F', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  arrow: { position: 'absolute', bottom: '8%', alignSelf: 'center', zIndex: 2, elevation: 2 },
  ahead: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: 'white', letterSpacing: -0.5 },
  hint: {
    position: 'absolute',
    top: 16,
    alignSelf: 'center',
    maxWidth: '88%',
    backgroundColor: 'rgba(16,24,31,0.72)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    zIndex: 3,
    elevation: 3,
  },
  hintText: { color: '#fff', fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
