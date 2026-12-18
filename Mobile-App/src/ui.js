import { View, Text, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Separator } from 'heroui-native';
import Icon from './Icon';
import { C } from './theme';
import { tick } from './store';

// Mảnh giao diện dùng chung cho mọi màn (một kiểu nút, một kiểu hàng, một kiểu bảng dưới).
export const float = { boxShadow: '0 0 0 0.5px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.08)' };
export const panelShadow = { boxShadow: '0 -0.5px 0 rgba(0,0,0,0.08), 0 -2px 12px rgba(0,0,0,0.06)' };

// Nút tròn nổi trên bản đồ.
export function FloatButton({ icon, onPress, label, color, style }) {
  return (
    <Button isIconOnly variant="tertiary" className="bg-surface" style={[float, style]} onPress={onPress} accessibilityLabel={label}>
      <Icon name={icon} color={color} />
    </Button>
  );
}

// Thanh trên của màn thường: nút lùi bên trái, tiêu đề giữa, chỗ trống bên phải cho cân.
export function TopBar({ title, onBack, right }) {
  const ins = useSafeAreaInsets();
  return (
    <View className="flex-row items-center px-4 pb-2" style={{ paddingTop: ins.top + 6 }}>
      <View className="w-12">
        {onBack && (
          <Button isIconOnly variant="tertiary" onPress={onBack} accessibilityLabel="Quay lại">
            <Icon name="arrow-left" />
          </Button>
        )}
      </View>
      <Text className="flex-1 text-center text-[17px] font-semibold text-foreground" numberOfLines={1}>{title}</Text>
      <View className="w-12 items-end">{right}</View>
    </View>
  );
}

// Bảng trắng ở dưới cùng, phủ lên bản đồ.
export function Panel({ children, className = '', noInset }) {
  const ins = useSafeAreaInsets();
  return (
    <View className={`absolute left-0 right-0 bottom-0 bg-white rounded-t-3xl px-4 pt-2 ${className}`} style={[panelShadow, { paddingBottom: noInset ? 12 : ins.bottom + 12 }]}>
      <View className="self-center w-9 h-[5px] rounded-full bg-[#d1d1d6] mb-3" />
      {children}
    </View>
  );
}

// Một hàng một dòng: icon, nhãn, giá trị bên phải, mũi tên nếu bấm được.
export function Row({ icon, label, value, onPress, chevron = !!onPress, right, strong }) {
  const body = (
    <View className="min-h-[52px] flex-row items-center gap-3 px-4">
      {icon && <Icon name={icon} size={20} color={C.ink2} />}
      <Text className={`flex-1 text-base text-foreground ${strong ? 'font-semibold' : ''}`} numberOfLines={1}>{label}</Text>
      {value != null && <Text className="text-[15px] text-muted" numberOfLines={1}>{value}</Text>}
      {right}
      {chevron && <Icon name="chevron-right" size={18} color="#c7c7cc" stroke={2} />}
    </View>
  );
  return onPress ? <Pressable className="active:bg-default" onPress={() => { tick(); onPress(); }}>{body}</Pressable> : body;
}

// Nhóm hàng trên nền xám, có vạch ngăn.
export function Group({ children, className = '' }) {
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View className={`bg-surface-secondary rounded-2xl overflow-hidden ${className}`}>
      {items.map((c, i) => (
        <View key={i}>
          {i > 0 && <Separator className="ml-4" />}
          {c}
        </View>
      ))}
    </View>
  );
}

// Công tắc chọn một trong vài lựa chọn (rãnh xám, lựa chọn đang bật nền trắng).
export function Segmented({ options, value, onChange, small }) {
  return (
    <View className={`flex-row rounded-xl bg-default p-0.5 ${small ? '' : 'self-stretch'}`}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} onPress={() => { tick(); onChange(o); }} className={`${small ? 'px-3' : 'flex-1'} h-9 rounded-[10px] items-center justify-center ${on ? 'bg-white' : ''}`} style={on ? float : null} accessibilityState={{ selected: on }}>
            <Text className={`text-[15px] ${on ? 'font-semibold text-foreground' : 'text-muted'}`}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// Nút chính rộng hết bề ngang.
export function MainButton({ children, onPress, icon, variant = 'primary' }) {
  return (
    <Button size="lg" variant={variant} className="w-full" onPress={onPress}>
      {icon && <Icon name={icon} size={18} color={variant === 'primary' ? '#fff' : C.ink} stroke={2} />}
      <Button.Label>{children}</Button.Label>
    </Button>
  );
}

// Tiêu đề nhỏ của một nhóm.
export const Label = ({ children }) => <Text className="text-[13px] font-semibold text-muted px-1 mb-1.5 mt-4">{children}</Text>;

// Thẻ thông tin ngắn một dòng (thay cho hàng chữ trong bảng xám): icon + chữ trên nền bo tròn.
export function Fact({ icon, children, color = C.ink2, tint }) {
  return (
    <View className="h-9 flex-row items-center gap-1.5 rounded-full px-3" style={{ backgroundColor: tint || '#F2F2F5' }}>
      {icon && <Icon name={icon} size={16} color={color} stroke={2} />}
      <Text className="text-[14px] font-medium" style={{ color: C.ink }} numberOfLines={1}>{children}</Text>
    </View>
  );
}

// Icon trong vòng tròn màu (màu nhóm điểm hoặc màu nhấn).
export function IconDot({ icon, color = C.accent, size = 40, soft }) {
  return (
    <View className="items-center justify-center rounded-full" style={{ width: size, height: size, backgroundColor: soft ? `${color}1A` : color }}>
      <Icon name={icon} size={Math.round(size * 0.48)} color={soft ? color : '#fff'} stroke={2.1} />
    </View>
  );
}
