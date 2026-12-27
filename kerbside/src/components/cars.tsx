import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Link } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { count, fullMoney, money } from '@/lib/format';
import { language, ltr, t } from '@/lib/i18n';
import { color, font, rarityColor } from '@/lib/theme';
import { CATEGORIES, RARITIES, type Car, type CarFacts, type Category, type Person, type Rarity } from '@/lib/types';
import { NumberPlate } from './plate';
import { Choices, Txt } from './ui';

/** A price or score. The Latin display face has no ₪, so that one character is set apart. */
export function Price({ children, size = 22 }: { children: string; size?: number }) {
  const hebrew = /[\u0590-\u05FF]/.test(children);
  const style = {
    fontFamily: hebrew ? font.bold : font.plate, color: color.text, fontSize: hebrew ? size * 0.82 : size,
    lineHeight: size * 1.12, writingDirection: hebrew ? 'rtl' : 'ltr',
  } as const;
  return (
    <Text style={style}>
      {children.startsWith('₪')
        ? <><Text style={{ fontFamily: font.hebrew, fontSize: size * 0.68 }}>₪</Text>{children.slice(1)}</>
        : children}
    </Text>
  );
}

const Diamond = ({ tint, size = 9 }: { tint: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 5, transform: [{ rotate: '45deg' }], backgroundColor: tint }} />
);

export function RarityMark({ rarity, size = 19 }: { rarity: Rarity; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.4 }}>
      <Diamond tint={rarityColor[rarity]} size={size / 2} />
      <Text style={{ fontFamily: font.bold, fontSize: size, color: rarityColor[rarity] }}>{t.rarity[rarity]}</Text>
    </View>
  );
}

/** Fills its parent. */
export function CarPhoto({ uri, label }: { uri: string | null; label: string }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' }]}>
      {uri
        ? <Image source={{ uri }} accessibilityLabel={label} contentFit="cover" transition={150} style={StyleSheet.absoluteFill} />
        : <Ionicons name="car-sport" size={56} color={color.line} />}
    </View>
  );
}

/** Edge-to-edge photo that melts into the page, with content over its lower end. */
export function PhotoHero({ uri, label, height = 380, children }: {
  uri: string | null; label: string; height?: number; children?: ReactNode;
}) {
  return (
    <View style={{ height, marginHorizontal: -16, justifyContent: 'flex-end', padding: 16, paddingBottom: 4 }}>
      <CarPhoto uri={uri} label={label} />
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.22, 0.42, 0.75, 1]}
        colors={['rgba(16,18,22,0.9)', 'rgba(16,18,22,0.6)', 'rgba(16,18,22,0)', 'rgba(16,18,22,0.6)', color.road]} />
      {children}
    </View>
  );
}

function CarTile({ car }: { car: Car }) {
  return (
    <Link href={{ pathname: '/car/[id]', params: { id: car.id } }} asChild>
      <Pressable accessibilityRole="link" accessibilityLabel={`${car.year} ${car.brand} ${car.model}, ${t.rarity[car.rarity]}, ${money(car.value_ils)}`}
        style={StyleSheet.flatten([styles.tile, { borderColor: rarityColor[car.rarity] }])}>
        <CarPhoto uri={car.photo_url} label="" />
        <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill} locations={[0, 0.3, 0.55, 1]}
          colors={['rgba(16,18,22,0.45)', 'rgba(16,18,22,0)', 'rgba(16,18,22,0.6)', 'rgba(16,18,22,0.98)']} />
        <View style={[styles.tag, { backgroundColor: rarityColor[car.rarity] }]}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.ink }}>{t.rarity[car.rarity]}</Text>
        </View>
        <View>
          <Txt v="small" numberOfLines={1}>{ltr(`${car.year} ${car.brand}`)}</Txt>
          <Txt v="title" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: language === 'he' ? 21 : 25, lineHeight: 29 }}>{ltr(car.model)}</Txt>
          <View style={{ alignItems: 'flex-start' }}><Price size={21}>{money(car.value_ils)}</Price></View>
        </View>
      </Pressable>
    </Link>
  );
}

/** What a garage is worth, over its most valuable car. */
export function GarageHero({ person, cars, children }: { person: Person; cars: Car[]; children?: ReactNode }) {
  const best = cars.reduce<Car | null>((a, b) => (!a || b.value_ils > a.value_ils ? b : a), null);
  return (
    <PhotoHero uri={best?.photo_url ?? null} label={best ? `${best.brand} ${best.model}` : ''} height={best ? 400 : 240}>
      <View style={{ position: 'absolute', top: 0, start: 16, end: 16 }}>{children}</View>
      <Txt>{t.garage.worth(person.username, cars.length)}</Txt>
      <View style={{ alignItems: 'flex-start' }}><Price size={64}>{fullMoney(cars.reduce((n, c) => n + c.value_ils, 0))}</Price></View>
    </PhotoHero>
  );
}

/** A garage split into sections, plus which rarities it has and is still missing. */
export function CarGrid({ cars }: { cars: Car[] }) {
  const [picked, setPicked] = useState<Category | 'all'>('all');
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const used = CATEGORIES.filter((k) => cars.some((c) => c.categories.includes(k)));
  const section = picked !== 'all' && used.includes(picked) ? picked : 'all';
  const shown = cars.filter((c) => (section === 'all' || c.categories.includes(section)) && (!rarity || c.rarity === rarity));
  return (
    <>
      <View style={styles.rarities}>
        {RARITIES.map((r) => {
          const n = cars.filter((c) => c.rarity === r).length;
          return (
            <Pressable key={r} disabled={!n} accessibilityRole="button" accessibilityLabel={`${t.rarity[r]} ${n}`}
              accessibilityState={{ selected: rarity === r, disabled: !n }} onPress={() => setRarity(rarity === r ? null : r)}
              style={[styles.rarity, rarity === r && { backgroundColor: color.raised }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Diamond tint={n ? rarityColor[r] : color.line} />
                <Text style={{ fontFamily: font.plate, fontSize: 23, color: n ? color.text : color.muted }}>{n}</Text>
              </View>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: font.semi, fontSize: 13, color: n ? rarityColor[r] : color.muted }}>{t.rarity[r]}</Text>
            </Pressable>
          );
        })}
      </View>
      <Choices value={section} onChange={(v) => { setPicked(v); setRarity(null); }}
        options={[
          { value: 'all' as const, label: t.garage.all(cars.length) },
          ...used.map((k) => ({ value: k, label: `${t.categories[k]} ${cars.filter((c) => c.categories.includes(k)).length}` })),
        ]} />
      {shown.length
        ? <View style={styles.grid}>{shown.map((c) => <CarTile key={c.id} car={c} />)}</View>
        : <Txt muted>{t.garage.noMatch}</Txt>}
    </>
  );
}

export function CarTitle({ car, rarity }: { car: CarFacts; rarity: Rarity }) {
  return (
    <View style={{ gap: 2, alignItems: 'flex-start' }}>
      <RarityMark rarity={rarity} />
      <Txt>{ltr(`${car.year} ${car.brand}`)}</Txt>
      <Txt v="hero" style={{ fontSize: 48, lineHeight: 54 }}>{ltr(car.model)}</Txt>
    </View>
  );
}

const Stat = ({ name, value }: { name: string; value: string }) => (
  <View style={styles.stat}>
    <View style={{ alignItems: 'flex-start' }}><Price size={25}>{value}</Price></View>
    <Txt v="small" muted>{name}</Txt>
  </View>
);

export function CarSheet({ car, plate }: { car: CarFacts; plate?: string | null }) {
  const rows: [string, string][] = [
    ...(car.generation ? [[t.car.generation, ltr(`${car.generation}, ${car.year_from}–${car.year_to}`)] as [string, string]] : []),
    [t.car.sections, car.categories.map((k) => t.categories[k]).join(', ')],
    [t.car.source, car.source === 'registry' ? t.car.fromRegistry : t.car.fromPhoto[car.confidence]],
  ];
  const fact = language === 'he' ? car.fun_fact_he ?? car.fun_fact : car.fun_fact;
  return (
    <View style={{ gap: 18 }}>
      <View style={{ alignItems: 'flex-start' }}>
        <Price size={52}>{fullMoney(car.value_ils)}</Price>
        <Txt muted>{t.car.rangeValue(money(car.value_low_ils), money(car.value_high_ils))}</Txt>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat name={t.car.built} value={count(car.units_produced)} />
        {car.horsepower ? <Stat name={t.car.hp} value={count(car.horsepower)} /> : null}
        {car.top_speed_kmh ? <Stat name={t.car.kmh} value={String(car.top_speed_kmh)} /> : null}
      </View>
      {fact ? <Txt>{fact}</Txt> : null}
      {plate ? (
        <View style={{ gap: 6 }}>
          <NumberPlate plate={plate} size={32} />
          <Txt v="small" muted>{t.car.platePrivate}</Txt>
        </View>
      ) : null}
      <View>
        {rows.map(([name, value]) => (
          <View key={name} style={styles.row}>
            <Txt muted>{name}</Txt>
            <Txt style={{ flexShrink: 1 }}>{value}</Txt>
          </View>
        ))}
      </View>
      <Txt v="small" muted>{t.car.estimate}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
  tile: {
    width: '48%', aspectRatio: 0.74, borderRadius: 14, borderWidth: 2, overflow: 'hidden',
    justifyContent: 'flex-end', padding: 11, backgroundColor: color.panel,
  },
  tag: { position: 'absolute', top: 0, start: 0, paddingHorizontal: 9, paddingVertical: 2, borderBottomEndRadius: 10 },
  rarities: { flexDirection: 'row', marginHorizontal: -4 },
  rarity: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingVertical: 4, paddingHorizontal: 2 },
  stat: { flex: 1, backgroundColor: color.panel, borderRadius: 12, padding: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 20, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
});
