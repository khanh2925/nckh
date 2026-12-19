import React from 'react';
import Svg, { Circle, Path, Rect, G, Ellipse } from 'react-native-svg';

// The small illustrations are composed for wide, shallow rows. The detail
// screen uses StepArt, whose taller scenes need more space to stay legible.
export const journeyPaper = { depart: '#EAF3FC', arrive: '#FFF2DF', visit: '#E7F5F1', firstday: '#FFF1DE' };

function Departure() {
  return (
    <G>
      <Circle cx={102} cy={55} r={36} fill="#CDE3F8" />
      <Path
        d="M7 71Q40 74 51 47T112 21"
        stroke="#6691BA"
        strokeDasharray="3 4"
        strokeWidth={1.5}
        fill="none"
      />
      <G transform="rotate(-16 80 42)">
        <Rect x={46} y={13} width={49} height={68} rx={5} fill="#1E4774" />
        <Rect x={50} y={13} width={48} height={68} rx={5} fill="#285C91" />
        <Circle cx={74} cy={41} r={12} stroke="#FFDA89" strokeWidth={1.7} fill="none" />
        <Path
          d="M62 41h24M74 29q-12 12 0 24 12-12 0-24M63 36h22M63 46h22M65 62h18"
          stroke="#FFDA89"
          strokeWidth={1.4}
          fill="none"
        />
      </G>
      <G transform="rotate(14 106 47)">
        <Rect x={85} y={27} width={55} height={62} rx={5} fill="#AFCEE8" />
        <Rect x={83} y={24} width={55} height={62} rx={5} fill="#FFF" />
        <Path d="M83 35v-6q0-5 5-5h45q5 0 5 5v6z" fill="#F3A337" />
        <Path d="M91 43h18m-18 6h27m-27 6h13" stroke="#7696B5" strokeWidth={2.5} />
        <Path d="M83 62h55" stroke="#A8BAC9" strokeDasharray="3 3" />
        <Path
          d="M92 68v11m3-11v11m4-11v11m2-11v11m3-11v11m5-11v11m3-11v11m4-11v11m4-11v11m2-11v11m6-11v11"
          stroke="#365572"
          strokeWidth={1.6}
        />
      </G>
      <Path d="M105 19l12-4-11-11 4-1 17 9 11-3q8 0 4 4l-15 6-7 13-4 1 3-12-14 2-5-5 3-1z" fill="#087D78" />
    </G>
  );
}
function Arrival() {
  return (
    <G>
      <Circle cx={91} cy={53} r={37} fill="#FFDFAB" />
      <Ellipse cx={90} cy={76} rx={63} ry={5} fill="#F0C993" />
      <G transform="rotate(8 102 56)">
        <Path d="M91 37V11h18v26" stroke="#395169" strokeWidth={3} fill="none" />
        <Rect x={88} y={7} width={24} height={6} rx={2} fill="#1F3951" />
        <Path d="M85 70v6m31-6v6" stroke="#1F3951" strokeWidth={5} strokeLinecap="round" />
        <Rect x={77} y={25} width={49} height={46} rx={7} fill="#C66128" />
        <Rect x={73} y={25} width={45} height={46} rx={7} fill="#F29435" />
        <Path
          d="M82 32v31m10-31v31m10-31v31m10-31v31"
          stroke="#FFBC63"
          strokeWidth={3.3}
          strokeLinecap="round"
        />
        <Path d="M109 18l6 12" stroke="#425F7B" strokeWidth={1.5} />
        <Rect x={110} y={29} width={11} height={17} rx={2} fill="#FFF9EE" transform="rotate(-21 115 30)" />
      </G>
      <Path d="M47 54v-9q0-11 11-11t11 11v9" fill="none" stroke="#254963" strokeWidth={4} />
      <Rect x={30} y={46} width={56} height={29} rx={8} fill="#215067" />
      <Rect x={27} y={46} width={49} height={29} rx={8} fill="#288881" />
      <Path d="M39 46v29m24-29v29" stroke="#174D58" strokeWidth={4} />
      <Path d="M45 56h12" stroke="#FBD38F" strokeWidth={4} />
    </G>
  );
}
function Appointment() {
  return (
    <G>
      <Circle cx={87} cy={50} r={38} fill="#C0E7DF" />
      <G transform="rotate(-12 73 44)">
        <Rect x={45} y={12} width={54} height={70} rx={5} fill="#25607B" />
        <Rect x={50} y={18} width={44} height={58} rx={2} fill="#FFF" />
        <Rect x={61} y={8} width={22} height={10} rx={4} fill="#F0A43D" />
        <Path d="M68 36h11m-5.5-5.5v11" stroke="#098776" strokeWidth={4} />
        <Path d="M58 50h28m-28 7h28m-28 7h16" stroke="#A4B9C3" strokeWidth={2.8} />
      </G>
      <Path
        d="M109 23q-19 30 4 32t18-32m-18 32q-5 27-23 20-9-4-5-14"
        fill="none"
        stroke="#237E79"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <Circle cx={85} cy={60} r={8} fill="#194969" />
      <Circle cx={85} cy={60} r={4} fill="#FCF4DA" />
    </G>
  );
}
function Class() {
  return (
    <G>
      <Circle cx={89} cy={52} r={37} fill="#FFDEAA" />
      <Path d="M37 69h87M46 55h75" stroke="#2F5777" strokeWidth={14} strokeLinecap="round" />
      <Path d="M36 69h89M45 55h76" stroke="#FFF" strokeWidth={8} />
      <Path d="M55 42h61" stroke="#DF7844" strokeWidth={8} strokeLinecap="round" />
      <Path d="M63 23v17q25 22 51 0V23z" fill="#356E8D" />
      <Path d="M44 24 88 6l47 18-47 18z" fill="#1E3F5D" />
      <Path d="M90 24l35 4v21" stroke="#ECA02C" strokeWidth={2.4} fill="none" />
      <Path d="M125 43l-4 11h8z" fill="#ECA02C" />
    </G>
  );
}
const art = { depart: Departure, arrive: Arrival, visit: Appointment, firstday: Class };
export default function JourneyArt({ journey }) {
  const Picture = art[journey];
  return Picture ? (
    <Svg width="100%" height="100%" viewBox="0 0 155 86" preserveAspectRatio="xMaxYMid meet">
      <Picture />
    </Svg>
  ) : null;
}
