export interface SnakeReference {
  id: string;
  species: string;
  region: string;
  features: string;
  imageUrl: string;
  sourceUrl: string;
  artist: string;
  license: string;
  licenseUrl: string;
}

export const SNAKE_REFERENCES: SnakeReference[] = [
  {
    id: 'spectacled-cobra',
    species: 'Spectacled Cobra (Naja naja)',
    region: 'India, including Odisha',
    features: 'Broad hood; paired spectacle-like marking may be visible',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/bd/Naja-naja-kobra-kopf.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Naja-naja-kobra-kopf.jpg',
    artist: 'Holger Krisp',
    license: 'CC BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
  },
  {
    id: 'common-krait',
    species: 'Common Krait (Bungarus caeruleus)',
    region: 'India, including Odisha',
    features: 'Usually slender, dark, with pale cross-bands; bands vary',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/9/92/Bungarus_caeruleus_157751749.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Bungarus_caeruleus_157751749.jpg',
    artist: 'Manoj Karingamadathil',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    id: 'russells-viper',
    species: "Russell's Viper (Daboia russelii)",
    region: 'South and Southeast Asia',
    features: 'Robust body; chain-like or oval dark markings',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/7/74/Daboia_russelii_A_Chawla01.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Daboia_russelii_A_Chawla01.jpg',
    artist: 'AChawla',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  {
    id: 'saw-scaled-viper',
    species: 'Saw-scaled Viper (Echis carinatus)',
    region: 'India and surrounding regions',
    features: 'Small, thick body; cross-shaped or wavy darker markings',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/8/82/Echis_carinatus_carinatus_78441611.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Echis_carinatus_carinatus_78441611.jpg',
    artist: 'Hopeland',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  },
  {
    id: 'rat-snake',
    species: 'Non-venomous Rat Snake (Ptyas mucosa)',
    region: 'India, including Odisha',
    features: 'Slender body; size, scale pattern, and head shape vary',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/1/11/Indian_Rat_Snake_%28Grey_and_Yellow%29.jpg',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Indian_Rat_Snake_(Grey_and_Yellow).jpg',
    artist: 'Augustus Binu',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
];
