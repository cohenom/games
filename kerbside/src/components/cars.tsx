import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { count, fullMoney, money } from '@/lib/format';
import { language, ltr, t } from '@/lib/i18n';
import { color, font, rarityColor } from '@/lib/theme';
import { CATEGORIES, type Car, type CarFacts, type Category, type Person, type Rarity } from '@/lib/types';
import { Choices, Txt } from './ui';

/** Money, shown as a number plate. */
export function Plate({ children, big }: { children: string; big?: boolean }) {
  const hebrew = /[\u0590-\u05FF]/.test(children);
  return (
    <View style={[styles.plate, big && { borderRadius: 8, paddingHorizontal: 14, borderWidth: 2.5 }]}>
      <Text style={{ fontFamily: hebrew ? font.bold : font.plate, color: color.ink, fontSize: big ? 44 : hebrew ? 16 : 19, lineHeight: big ? 50 : 23, letterSpacing: big ? 1.5 : 0.5, writingDirection: hebrew ? 'rtl' : 'ltr' }}>
        {children.startsWith('₪')
          ? <><Text style={{ fontFamily: font.shekel, fontSize: big ? 32 : 14 }}>₪</Text>{children.slice(1)}</>
          : children}
      </Text>
    </View>
  );
}

export function RarityMark({ rarity }: { rarity: Rarity }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 9, height: 9, borderRadius: 2, transform: [{ rotate: '45deg' }], backgroundColor: rarityColor[rarity] }} />
      <Text style={{ fontFamily: font.semi, fontSize: 17, color: rarityColor[rarity] }}>{t.rarity[rarity]}</Text>
    </View>
  );
}

export function CarPhoto({ uri, label, ratio = 4 / 3, width = '100%' }: {
  uri: string | null; label: string; ratio?: number; width?: DimensionValue;
}) {
  return (
    <View style={{ width, aspectRatio: ratio, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' }}>
      {uri
        ? <Image source={{ uri }} accessibilityLabel={label} contentFit="cover" transition={150} style={StyleSheet.absoluteFill} />
        : <Ionicons name="car-sport" size={52} color={color.line} />}
    </View>
  );
}

function CarTile({ car }: { car: Car }) {
  return (
    <Link href={{ pathname: '/car/[id]', params: { id: car.id } }} asChild>
      <Pressable accessibilityRole="link" style={styles.tile}>
        <CarPhoto uri={car.photo_url} label={`${car.brand} ${car.model}`} />
        <View style={{ height: 3, backgroundColor: rarityColor[car.rarity] }} />
        <View style={{ padding: 11, gap: 7, flex: 1 }}>
          <View style={{ flex: 1 }}>
            <Txt v="small" muted numberOfLines={1}>{ltr(`${car.year} ${car.brand}`)}</Txt>
            <Txt v="heading" numberOfLines={2}>{ltr(car.model)}</Txt>
          </View>
          <View style={styles.tileFoot}>
            <Plate>{money(car.value_ils)}</Plate>
            <RarityMark rarity={car.rarity} />
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

export function GarageHeader({ person, cars }: { person: Person; cars: Car[] }) {
  return (
    <View style={{ gap: 8, alignItems: 'flex-start' }}>
      <Txt muted>{t.garage.worth(person.username, cars.length)}</Txt>
      <Plate big>{fullMoney(cars.reduce((n, c) => n + c.value_ils, 0))}</Plate>
    </View>
  );
}

/** The sections of a garage: one per category that has cars in it. */
export function CarGrid({ cars }: { cars: Car[] }) {
  const [picked, setPicked] = useState<Category | 'all'>('all');
  const used = CATEGORIES.filter((k) => cars.some((c) => c.categories.includes(k)));
  const section = picked !== 'all' && used.includes(picked) ? picked : 'all';
  const shown = section === 'all' ? cars : cars.filter((c) => c.categories.includes(section));
  return (
    <>
      <Choices value={section} onChange={setPicked}
        options={[
          { value: 'all' as const, label: t.garage.all(cars.length) },
          ...used.map((k) => ({ value: k, label: `${t.categories[k]} ${cars.filter((c) => c.categories.includes(k)).length}` })),
        ]} />
      <View style={styles.grid}>{shown.map((c) => <CarTile key={c.id} car={c} />)}</View>
    </>
  );
}

export function CarSheet({ car, rarity, plate }: { car: CarFacts; rarity: Rarity; plate?: string | null }) {
  const rows: [string, string][] = [
    [t.car.range, t.car.rangeValue(money(car.value_low_ils), money(car.value_high_ils))],
    [t.car.built, t.car.builtValue(count(car.units_produced))],
    ...(car.generation ? [[t.car.generation, ltr(`${car.generation}, ${car.year_from}–${car.year_to}`)] as [string, string]] : []),
    ...(car.horsepower ? [[t.car.power, t.car.hp(count(car.horsepower))] as [string, string]] : []),
    ...(car.top_speed_kmh ? [[t.car.topSpeed, t.car.kmh(car.top_speed_kmh)] as [string, string]] : []),
    [t.car.sections, car.categories.map((k) => t.categories[k]).join(', ')],
    ...(plate ? [[t.car.plate, t.car.plateValue(ltr(plate))] as [string, string]] : []),
    [t.car.source, car.source === 'registry' ? t.car.fromRegistry : t.car.fromPhoto[car.confidence]],
  ];
  const fact = language === 'he' ? car.fun_fact_he ?? car.fun_fact : car.fun_fact;
  return (
    <View style={{ gap: 14 }}>
      <View>
        <Txt muted>{ltr(`${car.year} ${car.brand}`)}</Txt>
        <Txt v="hero">{ltr(car.model)}</Txt>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <Plate big>{fullMoney(car.value_ils)}</Plate>
        <RarityMark rarity={rarity} />
      </View>
      {fact ? <Txt>{fact}</Txt> : null}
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
  plate: { backgroundColor: color.plate, borderRadius: 4, paddingHorizontal: 7, borderWidth: 1.5, borderColor: color.ink, outlineWidth: 1, outlineColor: color.plate },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexBasis: 150, flexGrow: 1, maxWidth: 340, borderRadius: 12, overflow: 'hidden', backgroundColor: color.panel },
  tileFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 20, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
});
