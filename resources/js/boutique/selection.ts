import type { Language } from './i18n';
import type { Product } from './types';

/** Couleurs du logo, données à tour de rôle aux rayons et aux produits. */
const tones = ['gold', 'brown', 'sand', 'olive'] as const;
export type Tone = (typeof tones)[number];
export const toneAt = (index: number): Tone => tones[index % tones.length]!;
/** Une carte sur deux rangées de quatre ne tombe jamais sous une carte de la même couleur. */
export const tileTone = (index: number): Tone => toneAt(index + (Math.floor(index / 4) % 2) * 2);

interface Star {
    slug: string;
    tone: Tone;
    /** Le mot géant derrière le produit. */
    word: Record<Language, string>;
    around: string[];
}

/** Produits en vedette sur l'accueil. Un produit retiré de la vente disparaît tout seul. */
export const stars: Star[] = [
    {
        slug: 'crushed-dry-pepper',
        tone: 'brown',
        word: { de: 'Pfeffer', fr: 'Piment', en: 'Pepper' },
        around: ['maggi-2', 'arome', 'knorr', 'onga', 'zena'],
    },
    {
        slug: 'foco',
        tone: 'gold',
        word: { de: 'Kokos', fr: 'Coco', en: 'Coconut' },
        around: ['malta-guinness', 'special-orange-passion', 'vimto', 'fanta-exotic', 'sagiko'],
    },
    {
        slug: 'bigi-mama-2',
        tone: 'olive',
        word: { de: 'Yams', fr: 'Igname', en: 'Yam' },
        around: ['fufu-mix', 'macabo', 'golden-morn-maize', 'guinea-fresh', 'miondo'],
    },
    {
        slug: 'plantain-chips-slated',
        tone: 'brown',
        word: { de: 'Chips', fr: 'Chips', en: 'Chips' },
        around: ['takis-fuego', 'mambo-chocolat', 'parle-g', 'chip-de-banane-plantain', 'pure-butter'],
    },
    {
        slug: 'de-rica',
        tone: 'sand',
        word: { de: 'Tomate', fr: 'Tomate', en: 'Tomato' },
        around: ['mackerel-in-tomato-sauce', 'heinz-beanz', 'unica', 'palmnut-cream', 'royal-thai'],
    },
    {
        slug: 'ovaltine',
        tone: 'olive',
        word: { de: 'Malz', fr: 'Malt', en: 'Malt' },
        around: ['nestle-milo-powder', 'nestle-nido', 'quaker', 'nestle-cerelac', 'dakatine'],
    },
    {
        slug: 'prune',
        tone: 'gold',
        word: { de: 'Safou', fr: 'Safou', en: 'Safou' },
        around: ['patates-douces', 'macabo', 'ndole', 'pondu', 'bitter-leaves'],
    },
];

/** Trois produits devant chaque rayon ; un rayon absent d'ici montre ses premiers produits. */
export const aisleFronts: Record<string, string[]> = {
    assaisonnements: ['crushed-dry-pepper', 'maggi-2', 'zena'],
    boissons: ['fanta-exotic', 'coca-cola', 'foco'],
    friandises: ['takis-fuego', 'chip-de-banane-plantain', 'uin-nkuin-galette-darachide'],
    'huiles-de-cuisson': ['ja', 'zomi', 'palm-oil'],
    'produits-cosmetiques': ['cantu', 'palmers', 'vatika-naturals'],
    'produits-de-conserve': ['bama-real-mayonnaise', 'bigi-mama-2', 'dakatine'],
    'produits-frais': ['patates-douces', 'macabo', 'prune'],
    'produits-secs': ['golden-morn-maize', 'fufu-mix', 'hausa-koko'],
    'produits-surgeles': ['ndole', 'bitter-leaves', 'miondo'],
};

export const discoveries = [
    'maggi-2',
    'foco',
    'plantain-chips-slated',
    'zena',
    'golden-morn-maize',
    'zomi',
    'africana',
    'fufu-mix',
];

export const mealParts = {
    base: ['bigi-mama-2', 'riz-maharani', 'fufu-mix', 'macabo', 'banku-mix', 'patates-douces'],
    sauce: ['palmnut-cream', 'de-rica', 'africana', 'ndole', 'royal-thai', 'shito-2'],
    taste: ['maggi-2', 'crushed-dry-pepper', 'jumbo-aroma', 'zena', 'onga', 'arome'],
};

export const canBuy = (product: Product) => product.in_stock && product.price_cents !== null;

export function pick(products: Product[], slugs: string[]): Product[] {
    const bySlug = new Map(products.map((product) => [product.slug, product]));
    return slugs.flatMap((slug) => bySlug.get(slug) ?? []);
}
