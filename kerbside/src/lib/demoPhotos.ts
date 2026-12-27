import { Asset } from 'expo-asset';

const uri = (file: number) => Asset.fromModule(file).uri;

/** Photos for the demo's sample cars, by model. Who took them is in credits.ts. */
export const demoPhotos: Record<string, string> = {
  '911 GT3': uri(require('../../assets/demo/gt3.jpg')),
  'Golf GTI': uri(require('../../assets/demo/golf.jpg')),
  Yaris: uri(require('../../assets/demo/yaris.jpg')),
  'E-Type': uri(require('../../assets/demo/etype.jpg')),
  F40: uri(require('../../assets/demo/f40.jpg')),
  Veyron: uri(require('../../assets/demo/veyron.jpg')),
  Ghost: uri(require('../../assets/demo/ghost.jpg')),
  'Shelby GT500': uri(require('../../assets/demo/mustang.jpg')),
  Defender: uri(require('../../assets/demo/defender.jpg')),
  'Civic Si': uri(require('../../assets/demo/civic.jpg')),
  'Mazda 3': uri(require('../../assets/demo/mazda3.jpg')),
  Aventador: uri(require('../../assets/demo/aventador.jpg')),
  'Model S': uri(require('../../assets/demo/tesla.jpg')),
};

/** Behind the sign-in screen. Its credit comes first in credits.ts. */
export const coverPhoto = demoPhotos.F40;
