import { memo } from 'react';
import Svg, { Rect, Circle, Path, Ellipse, G } from 'react-native-svg';

// Shared materials for signs, glass, floors and luggage.
const BG = '#E9F3FA',
  L1 = '#CEDFEB',
  L2 = '#86B5D0',
  A = '#087C77',
  D = '#214365',
  W = '#FFFFFF';
const gold = '#F1A13F',
  clay = '#C5623F';

function Floor() {
  return (
    <G>
      <Path d="M-400 0h1100v196H-400z" fill="#DDECF6" />
      <Path d="M-400 9h1100v153H-400z" fill="#C9E3F4" />
      <Circle cx={240} cy={61} r={33} fill="#FFE4AD" />
      <Path
        d="M0 89h80Q64 73 50 78 35 54 12 77H0zM192 65h103q-13-9-24-8-15-23-36-9-15-3-23 11z"
        fill="#F7FCFE"
      />
      <Path
        d="M-400 140H0v-15h26v7h25v-27h18v12h17v22h83v-13h31v-16h12v10h28v-17h35v20h22v6h404v33H-400z"
        fill="#ABCEE4"
      />
      <Path
        d="M-400 162h1100M-400 91h1100M34 0v162M110 0v162M190 0v162M266 0v162"
        stroke="#F7FBFE"
        strokeWidth={5}
      />
      <Path d="M-400 196h1100v300H-400z" fill={L1} />
      <Path
        d="M27 196l-210 264M105 196 21 460m174-264 84 264m-6-264 210 264M-400 218h1100M-400 257h1100M-400 326h1100"
        stroke="#EEF5F9"
        strokeWidth={1.5}
      />
      <Ellipse cx={153} cy={199} rx={134} ry={7} fill="#A6BECE" opacity={0.65} />
    </G>
  );
}

function Checkin() {
  return (
    <G>
      <Floor />
      {/* Bảng số quầy */}
      <Rect x={147} y={58} width={6} height={56} fill={D} />
      <Rect x={100} y={30} width={100} height={46} rx={8} fill={D} />
      <Rect x={114} y={44} width={22} height={18} rx={3} fill={gold} />
      <Rect x={144} y={46} width={42} height={5} rx={2.5} fill={W} opacity={0.9} />
      <Rect x={144} y={56} width={28} height={5} rx={2.5} fill={W} opacity={0.5} />
      {/* Quầy */}
      <Rect x={70} y={120} width={170} height={78} rx={10} fill={L2} />
      <Rect x={60} y={110} width={190} height={16} rx={6} fill={A} />
      <Rect x={186} y={92} width={34} height={22} rx={4} fill={D} />
      <Path d="M74 126h162v7H74zM199 134v60h32v-60z" fill="#5D91B1" />
      <Path d="M91 150h52m-52 9h38" stroke="#D2E7F3" strokeWidth={4} />
      <Path d="M184 93h38v18h-38z" fill="#2A4962" />
      <Path d="M188 96h30v11h-30z" fill="#99DCD3" />
      {/* Băng cân hành lý */}
      <Rect x={244} y={170} width={46} height={28} rx={6} fill={L2} />
      <Rect x={244} y={164} width={46} height={8} rx={4} fill={D} />
      {/* Vali */}
      <Path d="M39 143v-24h18v24" stroke={D} strokeWidth={4} fill="none" />
      <Rect x={22} y={140} width={52} height={64} rx={10} fill={gold} />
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
      {[48, 104, 160, 216].map((x) => (
        <Rect key={x} x={x} y={160} width={44} height={20} rx={7} fill={A} />
      ))}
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
      <Rect x={40} y={118} width={52} height={44} rx={8} fill={gold} />
      <Rect x={110} y={126} width={44} height={36} rx={8} fill={D} />
      <Rect x={172} y={108} width={60} height={54} rx={9} fill={clay} />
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
      <Path
        d="M140 26 h20 M154 20 l6 6 l-6 6"
        stroke={W}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Rect x={232} y={150} width={56} height={34} rx={10} fill={D} />
      <Circle cx={246} cy={186} r={8} fill={D} />
      <Circle cx={276} cy={186} r={8} fill={D} />
      <Rect x={240} y={136} width={40} height={18} rx={6} fill={D} />
    </G>
  );
}

function Reception() {
  return (
    <G>
      <Floor />
      {/* Bảng gọi số */}
      <Rect x={96} y={26} width={108} height={50} rx={8} fill={D} />
      <Rect x={108} y={38} width={40} height={26} rx={4} fill={A} />
      <Rect x={156} y={40} width={36} height={6} rx={3} fill={W} opacity={0.85} />
      <Rect x={156} y={52} width={24} height={6} rx={3} fill={W} opacity={0.5} />
      {/* Quầy */}
      <Rect x={70} y={120} width={176} height={78} rx={10} fill={L2} />
      <Rect x={60} y={110} width={196} height={16} rx={6} fill={A} />
      <Rect x={188} y={90} width={36} height={22} rx={4} fill={D} />
      {/* Máy lấy số */}
      <Rect x={20} y={100} width={40} height={98} rx={8} fill={gold} />
      <Rect x={28} y={110} width={24} height={20} rx={3} fill={W} opacity={0.9} />
      <Rect x={30} y={140} width={20} height={4} rx={2} fill={D} />
      <Rect x={34} y={144} width={12} height={16} rx={2} fill={W} />
      {/* Ghế chờ */}
      <Rect x={256} y={160} width={40} height={16} rx={6} fill={D} />
      <Rect x={262} y={176} width={6} height={22} fill={D} />
      <Rect x={284} y={176} width={6} height={22} fill={D} />
    </G>
  );
}

function Payment() {
  return (
    <G>
      <Floor />
      {/* Biển thu phí */}
      <Rect x={60} y={30} width={84} height={34} rx={8} fill={A} />
      <Circle cx={80} cy={47} r={9} fill={W} opacity={0.9} />
      <Rect x={96} y={42} width={36} height={6} rx={3} fill={W} opacity={0.85} />
      {/* Quầy kính */}
      <Rect x={40} y={78} width={220} height={60} rx={8} fill={W} opacity={0.7} />
      <Rect x={146} y={78} width={4} height={60} fill={L2} />
      <Rect x={40} y={136} width={220} height={62} rx={8} fill={L2} />
      <Rect x={30} y={128} width={240} height={14} rx={6} fill={D} />
      {/* Máy quẹt thẻ và phiếu thu */}
      <Rect x={186} y={98} width={34} height={30} rx={6} fill={D} />
      <Rect x={192} y={104} width={22} height={10} rx={2} fill={A} />
      <Rect x={84} y={104} width={36} height={26} rx={3} fill={W} />
      <Rect x={90} y={110} width={24} height={3} rx={1.5} fill={L2} />
      <Rect x={90} y={117} width={16} height={3} rx={1.5} fill={L2} />
    </G>
  );
}

function Clinic() {
  return (
    <G>
      <Floor />
      {/* Cửa phòng khám */}
      <Rect x={60} y={40} width={96} height={158} rx={8} fill={L2} />
      <Rect x={72} y={56} width={72} height={142} rx={4} fill={W} />
      <Circle cx={132} cy={130} r={4} fill={D} />
      {/* Bảng số chờ */}
      <Rect x={170} y={44} width={86} height={48} rx={8} fill={D} />
      <Rect x={182} y={56} width={30} height={24} rx={4} fill={A} />
      <Rect x={220} y={58} width={26} height={6} rx={3} fill={W} opacity={0.85} />
      <Rect x={220} y={70} width={18} height={6} rx={3} fill={W} opacity={0.5} />
      {/* Dấu chữ thập */}
      <Rect x={98} y={22} width={20} height={6} rx={2} fill={A} />
      <Rect x={105} y={15} width={6} height={20} rx={2} fill={A} />
      {/* Băng ghế */}
      <Rect x={170} y={150} width={116} height={14} rx={6} fill={A} />
      <Rect x={164} y={164} width={128} height={8} rx={4} fill={D} />
      <Rect x={176} y={172} width={6} height={26} fill={D} />
      <Rect x={274} y={172} width={6} height={26} fill={D} />
    </G>
  );
}

function Testing() {
  return (
    <G>
      <Floor />
      {/* Bàn */}
      <Rect x={20} y={150} width={260} height={14} rx={6} fill={D} />
      <Rect x={36} y={164} width={10} height={34} fill={D} />
      <Rect x={254} y={164} width={10} height={34} fill={D} />
      {/* Giá ống nghiệm */}
      <Rect x={40} y={130} width={110} height={20} rx={4} fill={L2} />
      {[52, 76, 100, 124].map((x, i) => (
        <G key={x}>
          <Rect x={x} y={80} width={14} height={62} rx={7} fill={W} />
          <Rect x={x} y={110 - i * 6} width={14} height={32 + i * 6} rx={7} fill={i % 2 ? A : L2} />
        </G>
      ))}
      {/* Kính hiển vi */}
      <Rect x={196} y={138} width={66} height={12} rx={4} fill={A} />
      <Rect x={222} y={70} width={14} height={70} rx={4} fill={D} />
      <Path d="M206 74 L236 58 L242 70 L212 86 Z" fill={A} />
      <Rect x={204} y={112} width={40} height={8} rx={4} fill={L2} />
    </G>
  );
}

function Pharmacy() {
  return (
    <G>
      <Floor />
      {/* Kệ thuốc */}
      <Rect x={30} y={30} width={240} height={110} rx={10} fill={L2} />
      {[52, 92].map((y) => (
        <Rect key={y} x={30} y={y + 32} width={240} height={6} fill={D} />
      ))}
      {[44, 78, 112, 186, 220].map((x, i) => (
        <Rect
          key={x}
          x={x}
          y={i % 2 ? 54 : 48}
          width={26}
          height={i % 2 ? 30 : 36}
          rx={4}
          fill={i % 3 ? W : A}
        />
      ))}
      {[44, 80, 196, 232].map((x, i) => (
        <Rect key={x} x={x} y={96} width={28} height={28} rx={6} fill={i % 2 ? A : W} />
      ))}
      {/* Dấu chữ thập */}
      <Rect x={140} y={56} width={30} height={60} rx={8} fill={A} />
      <Rect x={125} y={71} width={60} height={30} rx={8} fill={A} />
      {/* Quầy */}
      <Rect x={20} y={150} width={260} height={48} rx={8} fill={A} />
      <Rect x={20} y={146} width={260} height={10} rx={5} fill={D} />
      <Rect x={200} y={128} width={30} height={20} rx={4} fill={W} />
    </G>
  );
}

function Entrance() {
  return (
    <G>
      <Floor />
      {/* Toà nhà */}
      <Rect x={30} y={40} width={240} height={158} rx={6} fill={clay} />
      <Rect x={20} y={28} width={260} height={18} rx={6} fill={D} />
      {[50, 100, 186, 236].map((x) => (
        <Rect key={x} x={x} y={62} width={22} height={30} rx={3} fill={W} opacity={0.8} />
      ))}
      {/* Cửa chính */}
      <Rect x={110} y={104} width={80} height={94} rx={6} fill={W} />
      <Rect x={148} y={104} width={4} height={94} fill={L2} />
      <Rect x={124} y={52} width={52} height={22} rx={6} fill={A} />
      {/* Cổng quẹt thẻ */}
      {[66, 214].map((x) => (
        <G key={x}>
          <Rect x={x} y={160} width={20} height={38} rx={5} fill={D} />
          <Rect x={x + 4} y={166} width={12} height={8} rx={2} fill={A} />
        </G>
      ))}
    </G>
  );
}

function Office() {
  return (
    <G>
      <Floor />
      {/* Kệ hồ sơ */}
      <Rect x={200} y={40} width={84} height={158} rx={8} fill={L2} />
      {[60, 106, 152].map((y) => (
        <G key={y}>
          <Rect x={200} y={y + 32} width={84} height={6} fill={D} />
          {[210, 226, 242, 258].map((x, i) => (
            <Rect
              key={x}
              x={x}
              y={y + 4 + (i % 2) * 4}
              width={12}
              height={28 - (i % 2) * 4}
              rx={2}
              fill={i % 2 ? A : W}
            />
          ))}
        </G>
      ))}
      {/* Bàn làm việc và máy tính */}
      <Rect x={20} y={140} width={164} height={12} rx={5} fill={D} />
      <Rect x={30} y={152} width={10} height={46} fill={D} />
      <Rect x={164} y={152} width={10} height={46} fill={D} />
      <Rect x={60} y={74} width={84} height={56} rx={6} fill={D} />
      <Rect x={68} y={82} width={68} height={40} rx={3} fill={A} />
      <Rect x={96} y={130} width={12} height={10} fill={D} />
      <Rect x={150} y={118} width={26} height={22} rx={3} fill={W} />
      <Rect x={154} y={124} width={18} height={3} rx={1.5} fill={L2} />
    </G>
  );
}

function Library() {
  return (
    <G>
      <Floor />
      {[24, 162].map((x0) => (
        <G key={x0}>
          <Rect x={x0} y={30} width={114} height={168} rx={8} fill={D} />
          {[40, 92, 144].map((y) => (
            <G key={y}>
              <Rect x={x0 + 8} y={y} width={98} height={44} fill={L1} />
              {[0, 14, 26, 42, 56, 70, 84].map((dx, i) => (
                <Rect
                  key={dx}
                  x={x0 + 12 + dx}
                  y={y + 6 + (i % 3) * 3}
                  width={i % 2 ? 10 : 12}
                  height={38 - (i % 3) * 3}
                  rx={2}
                  fill={i % 3 === 0 ? clay : i % 3 === 1 ? gold : W}
                />
              ))}
            </G>
          ))}
        </G>
      ))}
    </G>
  );
}

function Classroom() {
  return (
    <G>
      <Floor />
      {/* Bảng */}
      <Rect x={40} y={24} width={220} height={96} rx={8} fill={D} />
      <Rect x={50} y={34} width={200} height={76} rx={4} fill={A} />
      <Rect x={66} y={50} width={90} height={6} rx={3} fill={W} opacity={0.85} />
      <Rect x={66} y={64} width={60} height={6} rx={3} fill={W} opacity={0.55} />
      <Path
        d="M180 90 L200 60 L220 90 Z"
        fill="none"
        stroke={W}
        strokeWidth={4}
        strokeLinejoin="round"
        opacity={0.8}
      />
      {/* Bàn học */}
      {[24, 112, 200].map((x) => (
        <G key={x}>
          <Rect x={x} y={150} width={76} height={12} rx={5} fill={gold} />
          <Rect x={x + 8} y={162} width={8} height={36} fill={D} />
          <Rect x={x + 60} y={162} width={8} height={36} fill={D} />
          <Rect x={x + 22} y={138} width={30} height={12} rx={3} fill={W} />
        </G>
      ))}
    </G>
  );
}

const ART = {
  checkin: Checkin,
  security: Security,
  gate: Gate,
  baggage: Baggage,
  exit: Exit,
  reception: Reception,
  payment: Payment,
  clinic: Clinic,
  testing: Testing,
  pharmacy: Pharmacy,
  entrance: Entrance,
  office: Office,
  library: Library,
  classroom: Classroom,
};

function StepArt({ step, fit = 'meet' }) {
  const Art = ART[step] || Gate;
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 300 240"
      preserveAspectRatio={'xMidYMid ' + fit}
      style={{ backgroundColor: BG }}
    >
      <Art />
    </Svg>
  );
}

export default memo(StepArt);
