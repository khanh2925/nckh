import { memo } from 'react';
import Svg, { Rect, Circle, Path, Ellipse, G } from 'react-native-svg';

// Hình minh hoạ phẳng cho từng bước quy trình. Một họ màu xanh duy nhất.
const BG = '#EAF0FF', L1 = '#D3DFFD', L2 = '#A8C1FB', A = '#155DFC', D = '#1B3577', W = '#FFFFFF';

function Floor() {
  return <Rect x={0} y={196} width={300} height={44} fill={L1} />;
}

function Checkin() {
  return (
    <G>
      <Floor />
      {/* Bảng số quầy */}
      <Rect x={147} y={58} width={6} height={56} fill={D} />
      <Rect x={100} y={30} width={100} height={46} rx={8} fill={D} />
      <Rect x={114} y={44} width={22} height={18} rx={3} fill={A} />
      <Rect x={144} y={46} width={42} height={5} rx={2.5} fill={W} opacity={0.9} />
      <Rect x={144} y={56} width={28} height={5} rx={2.5} fill={W} opacity={0.5} />
      {/* Quầy */}
      <Rect x={70} y={120} width={170} height={78} rx={10} fill={L2} />
      <Rect x={60} y={110} width={190} height={16} rx={6} fill={A} />
      <Rect x={186} y={92} width={34} height={22} rx={4} fill={D} />
      {/* Băng cân hành lý */}
      <Rect x={244} y={170} width={46} height={28} rx={6} fill={L2} />
      <Rect x={244} y={164} width={46} height={8} rx={4} fill={D} />
      {/* Vali */}
      <Rect x={44} y={118} width={8} height={26} rx={4} fill={D} />
      <Rect x={22} y={140} width={52} height={64} rx={10} fill={A} />
      <Rect x={34} y={150} width={6} height={44} rx={3} fill={W} opacity={0.35} />
      <Rect x={56} y={150} width={6} height={44} rx={3} fill={W} opacity={0.35} />
      <Circle cx={32} cy={207} r={5} fill={D} />
      <Circle cx={64} cy={207} r={5} fill={D} />
    </G>
  );
}

function Security() {
  return (
    <G>
      <Floor />
      {/* Cổng từ */}
      <Rect x={96} y={52} width={20} height={146} rx={6} fill={L2} />
      <Rect x={172} y={52} width={20} height={146} rx={6} fill={L2} />
      <Rect x={90} y={38} width={108} height={24} rx={8} fill={D} />
      <Circle cx={144} cy={50} r={6} fill={A} />
      <Rect x={116} y={62} width={56} height={136} fill={W} opacity={0.55} />
      {/* Máy soi */}
      <Rect x={208} y={118} width={86} height={62} rx={10} fill={L2} />
      <Rect x={222} y={130} width={44} height={34} rx={5} fill={D} />
      <Rect x={200} y={178} width={100} height={8} rx={4} fill={D} />
      {/* Khay */}
      <Rect x={18} y={170} width={64} height={14} rx={4} fill={A} />
      <Rect x={30} y={150} width={26} height={22} rx={4} fill={D} />
      <Rect x={58} y={158} width={16} height={14} rx={3} fill={L2} />
      <Rect x={10} y={184} width={80} height={6} rx={3} fill={D} />
    </G>
  );
}

function Gate() {
  return (
    <G>
      <Floor />
      {/* Cửa kính nhìn ra sân đỗ */}
      <Rect x={30} y={24} width={240} height={140} rx={16} fill={W} />
      <Rect x={38} y={32} width={224} height={124} rx={10} fill={L1} />
      <Rect x={38} y={124} width={224} height={32} fill={L2} />
      {/* Máy bay */}
      <G>
        <Ellipse cx={156} cy={104} rx={74} ry={13} fill={W} />
        <Path d="M222 98 Q236 104 222 110 Z" fill={W} />
        <Path d="M90 100 L72 70 L86 70 L112 98 Z" fill={A} />
        <Path d="M140 106 L118 134 L134 134 L170 106 Z" fill={L2} />
        <Rect x={124} y={99} width={84} height={4} rx={2} fill={L2} />
      </G>
      <Rect x={148} y={32} width={4} height={124} fill={W} />
      {/* Ghế chờ */}
      <Rect x={40} y={176} width={220} height={8} rx={4} fill={D} />
      {[48, 104, 160, 216].map((x) => <Rect key={x} x={x} y={160} width={44} height={20} rx={7} fill={A} />)}
    </G>
  );
}

function Baggage() {
  return (
    <G>
      <Floor />
      <Rect x={26} y={44} width={110} height={44} rx={8} fill={D} />
      <Rect x={40} y={58} width={22} height={16} rx={3} fill={A} />
      <Rect x={70} y={60} width={50} height={5} rx={2.5} fill={W} opacity={0.8} />
      <Rect x={14} y={158} width={272} height={30} rx={15} fill={L2} />
      <Rect x={14} y={180} width={272} height={12} rx={6} fill={D} />
      <Rect x={40} y={118} width={52} height={44} rx={8} fill={A} />
      <Rect x={110} y={126} width={44} height={36} rx={8} fill={D} />
      <Rect x={172} y={108} width={60} height={54} rx={9} fill={A} />
      <Rect x={194} y={98} width={16} height={12} rx={4} fill="none" stroke={D} strokeWidth={4} />
      <Rect x={246} y={134} width={30} height={28} rx={6} fill={L1} />
    </G>
  );
}

function Exit() {
  return (
    <G>
      <Floor />
      <Rect x={70} y={34} width={160} height={164} rx={12} fill={L2} />
      <Rect x={84} y={50} width={62} height={148} fill={W} />
      <Rect x={154} y={50} width={62} height={148} fill={W} opacity={0.75} />
      <Rect x={98} y={12} width={104} height={28} rx={8} fill={A} />
      <Path d="M140 26 h20 M154 20 l6 6 l-6 6" stroke={W} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x={232} y={150} width={56} height={34} rx={10} fill={D} />
      <Circle cx={246} cy={186} r={8} fill={D} />
      <Circle cx={276} cy={186} r={8} fill={D} />
      <Rect x={240} y={136} width={40} height={18} rx={6} fill={D} />
    </G>
  );
}

const ART = { checkin: Checkin, security: Security, gate: Gate, baggage: Baggage, exit: Exit };

function StepArt({ step }) {
  const Art = ART[step] || Gate;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 240" preserveAspectRatio="xMidYMax meet" style={{ backgroundColor: BG }}>
      <Art />
    </Svg>
  );
}

export default memo(StepArt);
