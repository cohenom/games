import { Asset } from 'expo-asset';

const uri = (file: number) => Asset.fromModule(file).uri;

/** Photos for the demo's sample cars, by model. Who took them is in credits.ts. */
export const demoPhotos: Record<string, string> = {
  '911 GT3': uri(require('../../assets/demo/gt3.jpg')),
  'Golf GTI': uri(require('../../assets/demo/golf.jpg')),
  Yaris: uri(require('../../assets/demo/yaris.jpg')),
  'E-Type': uri(require('../../assets/demo/etype.jpg')),
  Veyron: uri(require('../../assets/demo/veyron.jpg')),
  Ghost: uri(require('../../assets/demo/ghost.jpg')),
  'Shelby GT500': uri(require('../../assets/demo/mustang.jpg')),
  Civic: uri(require('../../assets/demo/civic.jpg')),
  'Model S': uri(require('../../assets/demo/tesla.jpg')),
};

/** Behind the sign-in screen. Its credit comes first in credits.ts. */
export const coverPhoto = uri(require('../../assets/demo/f40.jpg'));
