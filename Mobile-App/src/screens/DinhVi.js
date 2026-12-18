import { View, Text } from 'react-native';
import { CloseButton } from 'heroui-native';
import { useApp } from '../store';
import { Panel, Group, Row } from '../ui';

// Màn m06: hỏi bạn đang ở đâu khi chưa có vị trí (trước khi chỉ đường).
export default function DinhVi({ params = {} }) {
  const { pop, replace } = useApp();
  return (
    <View className="absolute inset-0" pointerEvents="box-none">
      <Panel>
        <View className="flex-row items-center mb-3">
          <Text className="flex-1 text-xl font-semibold text-foreground">Bạn đang ở đâu?</Text>
          <CloseButton onPress={pop} accessibilityLabel="Đóng" />
        </View>
        <Group>
          <Row icon="scan-line" label="Quét mã QR gần bạn" value="±2 m" onPress={() => replace('qr', params)} />
          <Row icon="map-pin" label="Chọn trên bản đồ" value="±10 m" onPress={() => replace('pick', params)} />
        </Group>
      </Panel>
    </View>
  );
}
