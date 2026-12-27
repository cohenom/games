import { StyleSheet, Text, TextInput, View } from 'react-native';
import { formatPlate, plateDigits } from '@/lib/registry';
import { color, font } from '@/lib/theme';

const Strip = ({ size }: { size: number }) => (
  <View style={[styles.strip, { paddingHorizontal: size * 0.16 }]}>
    <Text style={{ color: '#fff', fontFamily: font.plate, fontSize: size * 0.4 }}>IL</Text>
  </View>
);

/** An Israeli number plate. */
export function NumberPlate({ plate, size = 26 }: { plate: string; size?: number }) {
  return (
    <View style={[styles.plate, { borderRadius: size * 0.2 }]}>
      <Strip size={size} />
      <Text style={[styles.number, { fontSize: size, lineHeight: size * 1.35, paddingHorizontal: size * 0.35 }]}>{formatPlate(plate)}</Text>
    </View>
  );
}

export function PlateInput({ value, onChange, onSubmit, label }: {
  value: string; onChange: (digits: string) => void; onSubmit: () => void; label: string;
}) {
  return (
    <View style={[styles.plate, { borderRadius: 10, alignSelf: 'stretch' }]}>
      <Strip size={44} />
      <TextInput accessibilityLabel={label} value={formatPlate(value)} onChangeText={(text) => onChange(plateDigits(text))}
        onSubmitEditing={onSubmit} keyboardType="number-pad" returnKeyType="search" maxLength={10}
        placeholder="123-45-678" placeholderTextColor="#7A6200"
        style={[styles.number, { flex: 1, minWidth: 0, height: 64, fontSize: 42, textAlign: 'center' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { flexDirection: 'row', direction: 'ltr', alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: color.plate },
  strip: { backgroundColor: '#1747B0', justifyContent: 'flex-end', paddingBottom: 4 },
  number: { color: color.ink, fontFamily: font.plate, letterSpacing: 1.5, writingDirection: 'ltr' },
});
