import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
// Import each icon separately so Metro skips the rest of the catalogue.
import { AirplaneTiltIcon } from 'phosphor-react-native/src/icons/AirplaneTilt';
import { GraduationCapIcon } from 'phosphor-react-native/src/icons/GraduationCap';
import { HospitalIcon } from 'phosphor-react-native/src/icons/Hospital';
import { BuildingOfficeIcon } from 'phosphor-react-native/src/icons/BuildingOffice';
import { MapTrifoldIcon } from 'phosphor-react-native/src/icons/MapTrifold';
import { CompassIcon } from 'phosphor-react-native/src/icons/Compass';
import { BookmarkSimpleIcon } from 'phosphor-react-native/src/icons/BookmarkSimple';
import { BuildingsIcon } from 'phosphor-react-native/src/icons/Buildings';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { GearSixIcon } from 'phosphor-react-native/src/icons/GearSix';
import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork';
import { WarningIcon } from 'phosphor-react-native/src/icons/Warning';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { SpeakerHighIcon } from 'phosphor-react-native/src/icons/SpeakerHigh';
import { VibrateIcon } from 'phosphor-react-native/src/icons/Vibrate';
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree';
import { QrCodeIcon } from 'phosphor-react-native/src/icons/QrCode';
import { CrosshairIcon } from 'phosphor-react-native/src/icons/Crosshair';
import { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
import { NavigationArrowIcon } from 'phosphor-react-native/src/icons/NavigationArrow';
import { StackIcon } from 'phosphor-react-native/src/icons/Stack';
import { AirplaneTakeoffIcon } from 'phosphor-react-native/src/icons/AirplaneTakeoff';
import { IdentificationCardIcon } from 'phosphor-react-native/src/icons/IdentificationCard';
import { ForkKnifeIcon } from 'phosphor-react-native/src/icons/ForkKnife';
import { StairsIcon } from 'phosphor-react-native/src/icons/Stairs';
import { ElevatorIcon } from 'phosphor-react-native/src/icons/Elevator';
import { StorefrontIcon } from 'phosphor-react-native/src/icons/Storefront';
import { BooksIcon } from 'phosphor-react-native/src/icons/Books';
import { FlaskIcon } from 'phosphor-react-native/src/icons/Flask';
import { PillIcon } from 'phosphor-react-native/src/icons/Pill';
import { CreditCardIcon } from 'phosphor-react-native/src/icons/CreditCard';
import { SignInIcon } from 'phosphor-react-native/src/icons/SignIn';
import { ClipboardTextIcon } from 'phosphor-react-native/src/icons/ClipboardText';
import { ChalkboardTeacherIcon } from 'phosphor-react-native/src/icons/ChalkboardTeacher';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { MinusIcon } from 'phosphor-react-native/src/icons/Minus';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { FlagCheckeredIcon } from 'phosphor-react-native/src/icons/FlagCheckered';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { ArrowRightIcon } from 'phosphor-react-native/src/icons/ArrowRight';
import { ArrowLeftIcon } from 'phosphor-react-native/src/icons/ArrowLeft';
import { ArrowsDownUpIcon } from 'phosphor-react-native/src/icons/ArrowsDownUp';
import { ArrowUpIcon } from 'phosphor-react-native/src/icons/ArrowUp';
import { ArrowDownIcon } from 'phosphor-react-native/src/icons/ArrowDown';
import { ArrowUpLeftIcon } from 'phosphor-react-native/src/icons/ArrowUpLeft';
import { ArrowUpRightIcon } from 'phosphor-react-native/src/icons/ArrowUpRight';
import { ArrowBendUpLeftIcon } from 'phosphor-react-native/src/icons/ArrowBendUpLeft';
import { ArrowBendUpRightIcon } from 'phosphor-react-native/src/icons/ArrowBendUpRight';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';

// Use the familiar two-person sign instead of a plumbing fixture.
function Restroom({ size, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Circle cx={5.5} cy={4} r={2} />
      <Circle cx={18.5} cy={4} r={2} />
      <Path d="M2 9q0-2 2-2h3q2 0 2 2v6H7.8v7h-2v-7h-.7v7h-2v-7H2zM17 7h3l2.8 9H21v6h-2.1v-6h-.8v6H16v-6h-1.8zM11.4 2h1.2v20h-1.2z" />
    </Svg>
  );
}

const glyphs = {
  wc: Restroom,
  plane: AirplaneTiltIcon,
  school: GraduationCapIcon,
  hospital: HospitalIcon,
  building: BuildingOfficeIcon,
  map: MapTrifoldIcon,
  compass: CompassIcon,
  bookmark: BookmarkSimpleIcon,
  manage: BuildingsIcon,
  search: MagnifyingGlassIcon,
  qr: QrCodeIcon,
  locate: CrosshairIcon,
  'map-pin': MapPinIcon,
  navigation: NavigationArrowIcon,
  layers: StackIcon,
  'plane-takeoff': AirplaneTakeoffIcon,
  ticket: IdentificationCardIcon,
  food: ForkKnifeIcon,
  elevator: ElevatorIcon,
  stairs: StairsIcon,
  store: StorefrontIcon,
  book: BooksIcon,
  lab: FlaskIcon,
  pill: PillIcon,
  payment: CreditCardIcon,
  entry: SignInIcon,
  'list-checks': ClipboardTextIcon,
  classroom: ChalkboardTeacherIcon,
  check: CheckIcon,
  x: XIcon,
  plus: PlusIcon,
  minus: MinusIcon,
  clock: ClockIcon,
  flag: FlagCheckeredIcon,
  down: CaretDownIcon,
  'chevron-right': CaretRightIcon,
  arrow: ArrowRightIcon,
  'arrow-left': ArrowLeftIcon,
  'arrow-up-down': ArrowsDownUpIcon,
  'arrow-up': ArrowUpIcon,
  'arrow-down': ArrowDownIcon,
  'arrow-up-left': ArrowUpLeftIcon,
  'arrow-up-right': ArrowUpRightIcon,
  'corner-up-left': ArrowBendUpLeftIcon,
  'corner-up-right': ArrowBendUpRightIcon,
  info: InfoIcon,
  camera: CameraIcon,
  settings: GearSixIcon,
  share: ShareNetworkIcon,
  warning: WarningIcon,
  trash: TrashIcon,
  speaker: SpeakerHighIcon,
  vibrate: VibrateIcon,
  more: DotsThreeIcon,
};

export default function Icon({
  name,
  size = 22,
  color = '#192532',
  filled = false,
  weight = 'regular',
  accent = color,
}) {
  const Glyph = glyphs[name] || InfoIcon;
  return (
    <Glyph
      size={size}
      color={color}
      weight={filled ? 'fill' : weight}
      duotoneColor={accent}
      duotoneOpacity={0.42}
    />
  );
}
