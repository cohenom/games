import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { CarPhoto, CarSheet } from '@/components/cars';
import { Button, ErrorText, Notice, Page, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { t } from '@/lib/i18n';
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

export default function ScanScreen() {
  const myId = useMyId();
  const cache = useQueryClient();
  const [photo, setPhoto] = useState<string | null>(null);
  const [cameraBlocked, setCameraBlocked] = useState(false);

  const identify = useMutation({
    mutationFn: async (asset: ImagePicker.ImagePickerAsset) => {
      const ready = await prepare(asset);
      setPhoto(ready.uri);
      return api.identify(myId, ready);
    },
  });
  const reset = () => { identify.reset(); collect.reset(); setPhoto(null); };
  const collect = useMutation({
    mutationFn: api.collect,
    onSuccess: (id) => {
      cache.invalidateQueries();
      reset();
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
    setPhoto(picked.assets[0].uri);
    identify.mutate(picked.assets[0]);
  }

  const scan = identify.data;
  const discard = () => { if (scan) api.discard(scan).catch(() => {}); reset(); };

  if (scan) {
    return (
      <Page top>
        <View style={{ borderRadius: 14, overflow: 'hidden' }}>
          <CarPhoto uri={photo} label={`${scan.car.brand} ${scan.car.model}`} ratio={3 / 2} />
        </View>
        {scan.duplicateOf ? (
          <Notice title={t.scan.duplicate}
            action={<Button compact label={t.scan.seeIt} onPress={() => {
              const id = scan.duplicateOf!;
              discard();
              router.push({ pathname: '/car/[id]', params: { id } });
            }} />}>
            {t.scan.duplicateBody}
          </Notice>
        ) : null}
        <CarSheet car={scan.car} rarity={scan.rarity} plate={scan.plate} />
        <ErrorText error={collect.error} />
        {scan.duplicateOf ? null : (
          <Button kind="primary" icon="add" label={t.scan.add} busy={collect.isPending} onPress={() => collect.mutate(scan)} />
        )}
        <Button label={t.scan.discard} disabled={collect.isPending} onPress={discard} />
      </Page>
    );
  }

  return (
    <Page top>
      <Txt v="title">{t.scan.title}</Txt>
      {photo ? (
        <View style={{ borderRadius: 14, overflow: 'hidden' }}>
          <CarPhoto uri={photo} label={t.scan.yourPhoto} ratio={3 / 2} />
        </View>
      ) : (
        <Txt muted>{t.scan.intro}</Txt>
      )}
      {identify.isPending ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12 }}>
          <ActivityIndicator color={color.plate} />
          <Txt>{t.scan.busy}</Txt>
        </View>
      ) : (
        <>
          <ErrorText error={identify.error} />
          {cameraBlocked ? (
            <Notice title={t.scan.cameraOff} action={<Button compact label={t.scan.openSettings} onPress={() => Linking.openSettings()} />}>
              {t.scan.cameraOffBody}
            </Notice>
          ) : null}
          <Button kind="primary" icon="camera" label={t.scan.take} onPress={() => pick('camera')} />
          <Button icon="image" label={t.scan.choose} onPress={() => pick('library')} />
        </>
      )}
    </Page>
  );
}
