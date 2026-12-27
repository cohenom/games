import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { CarPhoto, CarSheet } from '@/components/cars';
import { NumberPlate, PlateInput } from '@/components/plate';
import { Reveal, ScanningPhoto } from '@/components/reveal';
import { Button, ErrorText, Notice, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { language, ltr, t } from '@/lib/i18n';
import { isFullPlate, localName, lookupPlate, readPlates, type PlateRecord } from '@/lib/registry';
import { useMyId } from '@/lib/session';
import { color } from '@/lib/theme';

const LONGEST_SIDE = 1568;

/** Shrinks to a size that still shows badges and plates. Re-encoding also drops location data. */
async function prepare(asset: ImagePicker.ImagePickerAsset) {
  const job = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > LONGEST_SIDE) {
    job.resize(asset.width >= asset.height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE });
  }
  const { uri, base64 } = await (await job.renderAsync()).saveAsync({
    format: SaveFormat.JPEG, compress: 0.85, base64: true,
  });
  return { uri, base64: base64!.replace(/^data:.*?,/, '') };
}

function RecordCard({ record }: { record: PlateRecord }) {
  const today = new Date().toISOString().slice(0, 10);
  const date = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(language === 'he' ? 'he-IL' : 'en-GB');
  const details = [record.trim && ltr(record.trim), record.colour && localName(record.colour), record.fuel && localName(record.fuel)].filter(Boolean).join(', ');
  return (
    <View style={styles.record}>
      <NumberPlate plate={record.plate} />
      <View>
        <Txt muted>{ltr(`${record.car.year} ${record.car.brand}`)}</Txt>
        <Txt v="title">{ltr(record.car.model)}</Txt>
      </View>
      {details ? <Txt>{details}</Txt> : null}
      {record.testUntil ? (
        <Txt style={{ color: record.testUntil < today ? color.bad : color.text }}>
          {record.testUntil < today ? t.plate.testExpired(date(record.testUntil)) : t.plate.testValid(date(record.testUntil))}
        </Txt>
      ) : null}
      <Txt v="small" muted>{t.plate.addPhoto}</Txt>
    </View>
  );
}

export default function ScanScreen() {
  const myId = useMyId();
  const cache = useQueryClient();
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [plate, setPlate] = useState('');

  const lookup = useMutation({ mutationFn: lookupPlate });
  const record = lookup.data?.plate === plate ? lookup.data : undefined;
  const search = () => { if (isFullPlate(plate)) lookup.mutate(plate); };

  const identify = useMutation({
    mutationFn: async ({ asset, typed }: { asset: ImagePicker.ImagePickerAsset; typed: string | null }) => {
      const ready = await prepare(asset);
      if (typed) return api.identify(myId, ready, typed);
      // A photo can hold several plate-like numbers; the right one is on a real car.
      for (const seen of await readPlates(asset.uri)) {
        if (await lookupPlate(seen)) return api.identify(myId, ready, seen);
      }
      throw new Error('NO_PLATE');
    },
  });
  const photo = asset?.uri ?? null;
  const reset = () => { identify.reset(); collect.reset(); setAsset(null); };
  const clearPlate = () => { setPlate(''); lookup.reset(); };
  const collect = useMutation({
    mutationFn: api.collect,
    onSuccess: (id) => {
      cache.invalidateQueries();
      reset();
      clearPlate();
      router.push({ pathname: '/car/[id]', params: { id } });
    },
  });

  async function pick(from: 'camera' | 'library') {
    if (from === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      setCameraBlocked(!permission.granted);
      if (!permission.granted) return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const picked = from === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled) return;
    reset();
    setAsset(picked.assets[0]);
    identify.mutate({ asset: picked.assets[0], typed: record?.plate ?? null });
  }

  const scan = identify.data;
  const discard = () => { if (scan) api.discard(scan).catch(() => {}); reset(); clearPlate(); };

  if (scan) {
    return (
      <Page bleed>
        <Reveal key={scan.scanId} photo={photo} car={scan.car} rarity={scan.rarity}>
          {scan.duplicateOf ? (
            <Notice title={t.scan.duplicate}
              action={<Button compact label={t.scan.seeIt} onPress={() => {
                const id = scan.duplicateOf!;
                discard();
                router.push({ pathname: '/car/[id]', params: { id } });
              }} />}>
              {t.scan.duplicateBody}
            </Notice>
          ) : (
            <Button kind="primary" icon="add" label={t.scan.add} busy={collect.isPending} onPress={() => collect.mutate(scan)} />
          )}
          <ErrorText error={collect.error} />
          <CarSheet car={scan.car} plate={scan.plate} />
          <Button label={t.scan.wrongCar} disabled={collect.isPending} onPress={() => {
            api.discard(scan).catch(() => {});
            setPlate(scan.plate);
            identify.reset();
            collect.reset();
          }} />
          <Button label={t.scan.discard} disabled={collect.isPending} onPress={discard} />
        </Reveal>
      </Page>
    );
  }

  if (identify.isPending && photo) {
    return (
      <Page top>
        <Txt v="title">{t.scan.title}</Txt>
        <ScanningPhoto uri={photo} label={t.scan.yourPhoto} />
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <ActivityIndicator color={color.plate} />
          <Txt style={{ flexShrink: 1 }}>{t.scan.busy}</Txt>
        </View>
      </Page>
    );
  }

  // The plate wasn't readable, or it was the wrong one.
  if (asset) {
    const find = () => { if (isFullPlate(plate)) identify.mutate({ asset, typed: plate }); };
    return (
      <Page top>
        <Txt v="title">{t.scan.title}</Txt>
        <View style={{ height: 260, borderRadius: 16, overflow: 'hidden' }}><CarPhoto uri={asset.uri} label={t.scan.yourPhoto} /></View>
        <ErrorText error={identify.error} />
        <Txt v="heading">{t.scan.typePlate}</Txt>
        <PlateInput label={t.scan.typePlate} value={plate} onChange={setPlate} onSubmit={find} />
        <Button kind="primary" icon="search" label={t.scan.find} disabled={!isFullPlate(plate)} onPress={find} />
        <Button label={t.scan.otherPhoto} onPress={() => { reset(); clearPlate(); }} />
      </Page>
    );
  }

  return (
    <Page top>
      <Txt v="title">{t.scan.title}</Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={t.scan.take} onPress={() => pick('camera')}
        style={({ pressed }) => [styles.finder, { opacity: pressed ? 0.75 : 1 }]}>
        {([[0, 0], [0, 1], [1, 0], [1, 1]] as const).map(([bottom, end]) => (
          <View key={`${bottom}${end}`} style={[styles.corner, bottom ? { bottom: 14, borderBottomWidth: 4 } : { top: 14, borderTopWidth: 4 },
            end ? { right: 14, borderRightWidth: 4 } : { left: 14, borderLeftWidth: 4 }]} />
        ))}
        <View style={styles.shutter}><Ionicons name="camera" size={38} color={color.ink} /></View>
        <Txt v="heading">{t.scan.take}</Txt>
        <Txt v="small" muted style={{ textAlign: 'center' }}>{t.scan.intro}</Txt>
      </Pressable>
      {cameraBlocked ? (
        <Notice title={t.scan.cameraOff} action={<Button compact label={t.scan.openSettings} onPress={() => Linking.openSettings()} />}>
          {t.scan.cameraOffBody}
        </Notice>
      ) : null}
      <Button icon="image" label={t.scan.choose} onPress={() => pick('library')} />

      <View style={{ gap: 10, marginTop: 10 }}>
        <Txt v="heading">{t.plate.title}</Txt>
        <PlateInput label={t.plate.title} value={plate} onSubmit={search}
          onChange={(v) => { setPlate(v); if (lookup.isError || lookup.data === null) lookup.reset(); }} />
        {record ? <RecordCard record={record} /> : (
          <>
            {lookup.data === null ? <Txt>{t.plate.notFound}</Txt> : <Txt v="small" muted>{lookup.isPending ? t.plate.busy : t.plate.about}</Txt>}
            <ErrorText error={lookup.error} />
            <Button icon="search" label={t.plate.search} busy={lookup.isPending} disabled={!isFullPlate(plate)} onPress={search} />
          </>
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  finder: { minHeight: 280, borderRadius: 20, backgroundColor: color.panel, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 38 },
  corner: { position: 'absolute', width: 34, height: 34, borderColor: color.plate },
  shutter: { width: 84, height: 84, borderRadius: 42, backgroundColor: color.plate, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  record: { backgroundColor: color.panel, borderRadius: 14, padding: 16, gap: 10 },
});
