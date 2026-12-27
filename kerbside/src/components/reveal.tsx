import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { color, rarityColor } from '@/lib/theme';
import { RARITIES, type CarFacts, type Rarity } from '@/lib/types';
import { CarPhoto, CarTitle, PhotoHero } from './cars';

const native = Platform.OS !== 'web';

/** A line sweeping over the photo while the car is being identified. */
export function ScanningPhoto({ uri, label }: { uri: string; label: string }) {
  const sweep = useRef(new Animated.Value(0)).current;
  const height = 300;
  useEffect(() => {
    const ease = { duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: native };
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(sweep, { toValue: 1, ...ease }), Animated.timing(sweep, { toValue: 0, ...ease }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [sweep]);
  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden' }}>
      <CarPhoto uri={uri} label={label} />
      <Animated.View style={{ height: 3, backgroundColor: color.plate, transform: [{ translateY: sweep.interpolate({ inputRange: [0, 1], outputRange: [8, height - 11] }) }] }} />
    </View>
  );
}

const SHARDS = Array.from({ length: 14 }, (_, i) => ({ angle: (i / 14) * Math.PI * 2, reach: 110 + (i % 3) * 45, size: 8 + (i % 4) * 4 }));

/** Shows what was found. The rarer the car, the longer it holds back. */
export function Reveal({ photo, car, rarity, children }: { photo: string | null; car: CarFacts; rarity: Rarity; children: ReactNode }) {
  const level = RARITIES.indexOf(rarity);
  const veil = useRef(new Animated.Value(1)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const details = useRef(new Animated.Value(0)).current;
  const [title, setTitle] = useState(false);

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (!live) return;
      if (still) { veil.setValue(0); burst.setValue(1); details.setValue(1); setTitle(true); return; }
      const run = (value: Animated.Value, toValue: number, duration: number) =>
        Animated.timing(value, { toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: native });
      Animated.delay(250 + level * 180).start(() => {
        if (!live) return;
        setTitle(true);
        if (native) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          if (level >= 3) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        }
        Animated.parallel([run(veil, 0, 450 + level * 90), run(burst, 1, 1400), Animated.sequence([Animated.delay(250), run(details, 1, 450)])]).start();
      });
    });
    return () => { live = false; };
  }, [burst, details, level, veil]);

  return (
    <View style={{ gap: 18 }}>
      <View>
        <PhotoHero uri={photo} label={`${car.brand} ${car.model}`} height={430}>
          <View style={{ minHeight: 110 }}>{title ? <CarTitle car={car} rarity={rarity} /> : null}</View>
        </PhotoHero>
        <Animated.View pointerEvents="none" style={[styles.veil, { backgroundColor: rarityColor[rarity], opacity: veil }]} />
        {level >= 3 ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            {SHARDS.map((s, i) => (
              <Animated.View key={i} style={{
                position: 'absolute', width: s.size, height: s.size, borderRadius: 2, backgroundColor: i % 3 ? color.text : rarityColor[rarity],
                opacity: burst.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(s.angle) * s.reach] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(s.angle) * s.reach] }) },
                  { rotate: '45deg' },
                ],
              }} />
            ))}
          </View>
        ) : null}
      </View>
      <Animated.View style={{ gap: 18, opacity: details, transform: [{ translateY: details.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ veil: { position: 'absolute', top: 0, bottom: 0, start: -16, end: -16 } });
