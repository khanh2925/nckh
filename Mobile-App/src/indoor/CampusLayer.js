import React from 'react';
import { Circle, G, Path, Polyline } from 'react-native-svg';
import { walkways } from './campus';

const groves = [
  [48, 125],
  [54, 132],
  [65, 126],
  [76, 122],
  [90, 112],
  [101, 107],
  [109, 101],
  [68, 169],
  [73, 181],
  [81, 176],
  [83, 160],
  [125, 149],
  [133, 146],
  [142, 142],
  [146, 96],
  [151, 90],
  [156, 110],
  [159, 117],
  [173, 128],
  [195, 67],
  [201, 76],
  [137, 287],
  [147, 278],
  [157, 266],
  [174, 260],
  [190, 249],
  [211, 236],
  [223, 226],
  [246, 211],
  [261, 198],
  [270, 194],
  [280, 188],
  [117, 299],
  [125, 309],
];

function CampusLayer({ ground, land }) {
  return (
    <G transform={`translate(${land.dx} ${land.dy}) scale(${land.kx} ${land.ky})`}>
      {ground.roads.map(([w, d], i) => (
        <Path
          key={i}
          d={d}
          fill="none"
          stroke="#fff"
          strokeWidth={w}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <Path
        d={ground.campus}
        fill="#e4efdf"
        stroke="#b8ceba"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
      />
      <G transform="translate(3000 3000) scale(6)">
        <Path d="M45 113L168 55 220 110 238 133 91 202 66 191Z" fill="#eff3e7" />
        {walkways.map((pts, i) => (
          <Polyline
            key={i}
            points={pts.map((p) => p.join(',')).join(' ')}
            stroke="#fff"
            strokeWidth={i === 0 ? 10 : 6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
        <Circle cx={93} cy={138} r={14} fill="#fff" />
        <Circle cx={93} cy={138} r={7} fill="#bfdcbd" />
        {groves.map(([cx, cy], i) => (
          <Circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 4.1 : 3.2} fill={i % 2 ? '#b8d8b4' : '#aaceab'} />
        ))}
      </G>
    </G>
  );
}

export default React.memo(CampusLayer);
