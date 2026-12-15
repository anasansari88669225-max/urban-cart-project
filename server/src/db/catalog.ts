/**
 * Urban Cart starter catalog.
 *
 * Curated fictional premium brands (Sonique, Nexora, Kiro, Lumenor, Volt,
 * Halcyon, Meridian, Ember, Loam, Halide, Anchor, Cityfold, Novaphone) so the
 * demo store ships with realistic, coherent product data. Image paths point
 * at /images/products/<slug>-<n>.jpg in client/public (seeded by the image
 * pipeline; see scripts/README note in the project README).
 */

export interface CatalogSpec {
  label: string;
  value: string;
}

export interface CatalogReviewSeed {
  author: string;
  rating: number;
  title: string;
  body: string;
}

export interface CatalogProduct {
  name: string;
  slug: string;
  brand: string;
  categorySlug: string;
  description: string;
  basePrice: number;
  discountPercentage: number;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  stockQuantity: number;
  lowStockThreshold: number;
  specs: CatalogSpec[];
  tags: string[];
  imageQueries: string[];
  reviews: CatalogReviewSeed[];
}

export interface CatalogCategory {
  name: string;
  slug: string;
  description: string;
  imageQuery: string;
  position: number;
}

export const CATALOG_CATEGORIES: CatalogCategory[] = [
  {
    name: 'Audio & Sound',
    slug: 'audio',
    description: 'Headphones, earbuds and speakers tuned for people who listen closely.',
    imageQuery: 'premium wireless over-ear headphones and bluetooth speaker product photography on dark background',
    position: 1,
  },
  {
    name: 'Computers & Tech',
    slug: 'computers',
    description: 'Laptops, desktops and desk peripherals engineered for focused work.',
    imageQuery: 'modern slim laptop and mechanical keyboard on minimal desk setup',
    position: 2,
  },
  {
    name: 'Phones & Tablets',
    slug: 'phones-tablets',
    description: 'Everyday devices with displays worth staring at and batteries that last.',
    imageQuery: 'flagship smartphone and tablet flat lay on clean studio background',
    position: 3,
  },
  {
    name: 'Wearables',
    slug: 'wearables',
    description: 'Watches, bands and rings that track your day without getting in the way.',
    imageQuery: 'smartwatch and fitness tracker on wrist close-up product photography',
    position: 4,
  },
  {
    name: 'Cameras & Drones',
    slug: 'cameras',
    description: 'Mirrorless bodies, glass and drones for creators who ship.',
    imageQuery: 'mirrorless camera with prime lens product photography studio',
    position: 5,
  },
  {
    name: 'Gaming',
    slug: 'gaming',
    description: 'Handhelds, controllers and headsets built for long sessions.',
    imageQuery: 'handheld gaming console and pro controller product photography neon light',
    position: 6,
  },
  {
    name: 'Smart Home & Living',
    slug: 'smart-living',
    description: 'Objects that make a city apartment feel considered.',
    imageQuery: 'minimal smart home devices coffee maker and plant on modern shelf',
    position: 7,
  },
];

export const CATALOG_PRODUCTS: CatalogProduct[] = [
  // ---------------------------------------------------------------- Audio
  {
    name: 'Sonique Halo Pro ANC Headphones',
    slug: 'sonique-halo-pro-anc-headphones',
    brand: 'Sonique',
    categorySlug: 'audio',
    description:
      'The Halo Pro is our reference over-ear: hybrid active noise cancellation that erases subway hum, 40 mm beryllium-coated drivers with a warm but detailed signature, and a 40-hour battery that survives the longest travel week. Multipoint Bluetooth 5.4 hops between your laptop and phone without a menu dive.',
    basePrice: 279,
    discountPercentage: 20,
    isFeatured: true,
    isTrending: true,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 42,
    lowStockThreshold: 8,
    specs: [
      { label: 'Driver', value: '40 mm beryllium-coated dynamic' },
      { label: 'Noise cancellation', value: 'Hybrid ANC, 4 mics' },
      { label: 'Battery life', value: '40 h (ANC on), 5 min quick charge = 4 h' },
      { label: 'Connectivity', value: 'Bluetooth 5.4, multipoint, USB-C, 3.5 mm' },
      { label: 'Codecs', value: 'LDAC, aptX Adaptive, AAC, SBC' },
      { label: 'Weight', value: '252 g' },
      { label: 'In the box', value: 'Hard case, USB-C cable, audio cable' },
    ],
    tags: ['headphones', 'anc', 'wireless', 'travel', 'music', 'noise cancelling'],
    imageQueries: [
      'premium wireless over-ear noise cancelling headphones product photography dark background',
      'black over-ear headphones on wooden desk next to coffee cup',
    ],
    reviews: [
      {
        author: 'Marcus T.',
        rating: 5,
        title: 'Flights changed forever',
        body: 'Wore these on a nine-hour flight and forgot they were on. Engine noise just vanishes, and the case actually fits in a jacket pocket.',
      },
      {
        author: 'Priya S.',
        rating: 4,
        title: 'Great sound, snug for glasses',
        body: 'Sound is superb and the app EQ is genuinely useful. They clamp a little over sunglasses, but on the third notch of the headband it settles in.',
      },
      {
        author: 'Deniz K.',
        rating: 5,
        title: 'Battery claims are real',
        body: 'Two weeks of commutes on one charge. Multipoint switching between my phone and work laptop has worked flawlessly for six months now.',
      },
    ],
  },
  {
    name: 'Sonique Halo Air Headphones',
    slug: 'sonique-halo-air-headphones',
    brand: 'Sonique',
    categorySlug: 'audio',
    description:
      'All-day over-ears at 208 g. The Halo Air keeps the warm Sonique tuning and light adaptive noise cancellation, drops the bulk, and still runs 30 hours per charge. The flat-folding design slides into a laptop sleeve.',
    basePrice: 149,
    discountPercentage: 10,
    isFeatured: false,
    isTrending: false,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 55,
    lowStockThreshold: 8,
    specs: [
      { label: 'Driver', value: '38 mm dynamic' },
      { label: 'Noise cancellation', value: 'Adaptive ANC' },
      { label: 'Battery life', value: '30 h (ANC on)' },
      { label: 'Connectivity', value: 'Bluetooth 5.3, multipoint, USB-C' },
      { label: 'Weight', value: '208 g' },
    ],
    tags: ['headphones', 'wireless', 'lightweight', 'commute', 'music'],
    imageQueries: [
      'lightweight wireless over-ear headphones on minimal white background product photo',
      'grey headphones folded flat in carrying pouch',
    ],
    reviews: [
      {
        author: 'Amara O.',
        rating: 5,
        title: 'Perfect desk-to-train pair',
        body: 'I wanted headphones I could wear for a full workday without hot ears. These breathe better than anything else I have owned under $200.',
      },
      {
        author: 'Julian F.',
        rating: 4,
        title: 'Solid value',
        body: 'ANC is more gentle than the Pro but honestly fine for open-plan offices. Build feels durable after four months of daily backpack life.',
      },
    ],
  },
  {
    name: 'Sonique Drift Buds 2',
    slug: 'sonique-drift-buds-2',
    brand: 'Sonique',
    categorySlug: 'audio',
    description:
      'Featherweight buds with a punchy low end. Drift Buds 2 add light ANC, a 28-hour case and wear detection, and they disappear in your ears at 4.1 g each. IPX5 means rain and gym sessions are non-events.',
    basePrice: 89,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: true,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 120,
    lowStockThreshold: 15,
    specs: [
      { label: 'Driver', value: '10 mm dynamic, dual chamber' },
      { label: 'Noise cancellation', value: 'Light ANC + transparency' },
      { label: 'Battery life', value: '7 h buds + 21 h case' },
      { label: 'Water resistance', value: 'IPX5' },
      { label: 'Weight', value: '4.1 g per bud' },
    ],
    tags: ['earbuds', 'wireless', 'anc', 'gym', 'commute', 'budget'],
    imageQueries: [
      'wireless earbuds with charging case product photography on colored background',
      'white bluetooth earbuds in open case macro shot',
    ],
    reviews: [
      {
        author: 'Kevin R.',
        rating: 5,
        title: 'Best sub-$100 buds I have tried',
        body: 'They pair instantly every single time and the case pocketability is unmatched. Bass is fun without drowning vocals.',
      },
      {
        author: 'Sofia L.',
        rating: 4,
        title: 'ANC is subtle',
        body: 'Do not expect over-ear silence, but bus rumble fades enough to hear podcasts. Call quality surprised my colleagues too.',
      },
      {
        author: 'Tom H.',
        rating: 5,
        title: 'Runs with no drama',
        body: 'Sweaty 10 km runs, three storms, zero issues. The touch controls do not trigger when adjusting the fit, which is rarer than it should be.',
      },
    ],
  },
  {
    name: 'Meridian Field Speaker 2',
    slug: 'meridian-field-speaker-2',
    brand: 'Meridian',
    categorySlug: 'audio',
    description:
      'A ruggedized portable with a passive radiator that punches far above its size. IP67, 24 hours of play, stereo pairing with a second unit, and a shoulder strap that makes it a picnic fixture. The bass radiator visibly moves — that is the point.',
    basePrice: 119,
    discountPercentage: 15,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 34,
    lowStockThreshold: 6,
    specs: [
      { label: 'Output', value: '30 W with dual passive radiators' },
      { label: 'Battery life', value: '24 h at 50% volume' },
      { label: 'Water resistance', value: 'IP67 dustproof and waterproof' },
      { label: 'Extras', value: 'USB-C power out (10 W), stereo pairing' },
    ],
    tags: ['speaker', 'portable', 'outdoor', 'waterproof', 'bluetooth'],
    imageQueries: [
      'rugged portable bluetooth speaker outdoors product photography',
      'waterproof bluetooth speaker with strap on picnic table',
    ],
    reviews: [
      {
        author: 'Nadia P.',
        rating: 5,
        title: 'Beach approved',
        body: 'Sand, salt water, two drops on concrete — still flawless. Loud enough that the neighbors politely asked us to lower it after 22:00.',
      },
      {
        author: 'Igor M.',
        rating: 4,
        title: 'Big sound, small tradeoffs',
        body: 'Battery is honest at about 20 hours of real use. Highs get slightly harsh at max volume, but at normal levels it is lovely.',
      },
    ],
  },
  {
    name: 'Meridian Loft 300 Smart Speaker',
    slug: 'meridian-loft-300-smart-speaker',
    brand: 'Meridian',
    categorySlug: 'audio',
    description:
      'The living-room anchor: a three-way system with real midrange, room-tuning that adapts to your walls, and voice control that respects your privacy — the mic switch physically disconnects. Streams everything from your phone or the built-in apps.',
    basePrice: 199,
    discountPercentage: 0,
    isFeatured: true,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 18,
    lowStockThreshold: 5,
    specs: [
      { label: 'System', value: '3-way: tweeter, mid, woofer' },
      { label: 'Room tuning', value: 'Auto calibration via mic' },
      { label: 'Voice assistant', value: 'Built-in, hardware mic cutoff' },
      { label: 'Connectivity', value: 'Wi-Fi 6, Bluetooth 5.3, Ethernet, AirPlay' },
    ],
    tags: ['speaker', 'smart home', 'hifi', 'living room', 'streaming'],
    imageQueries: [
      'premium fabric smart home speaker on wooden side table interior photo',
      'modern bookshelf smart speaker in living room with plants',
    ],
    reviews: [
      {
        author: 'Grace W.',
        rating: 5,
        title: 'Room-filling without shouting',
        body: 'The auto-calibration genuinely changed the sound in my awkward L-shaped living room. Vocals sound like they are in the room.',
      },
      {
        author: 'Peter A.',
        rating: 4,
        title: 'Privacy switch is the win',
        body: 'Bought it for the hardware mic cut-off. Wish it had a battery for balcony duty, but as a home unit it is superb.',
      },
    ],
  },

  // ------------------------------------------------------------ Computers
  {
    name: 'Nexora Book Air 13',
    slug: 'nexora-book-air-13',
    brand: 'Nexora',
    categorySlug: 'computers',
    description:
      'A 1.1 kg magnesium ultrabook that survives a 14-hour day. The 13.3" 2.8K OLED panel covers 100% DCI-P3 for design work, the fanless chassis stays silent under normal load, and the keyboard has 1.4 mm of travel that writers actually notice.',
    basePrice: 999,
    discountPercentage: 8,
    isFeatured: true,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: true,
    stockQuantity: 15,
    lowStockThreshold: 4,
    specs: [
      { label: 'Display', value: '13.3" 2.8K OLED, 60 Hz, 400 nits, 100% DCI-P3' },
      { label: 'Processor', value: 'Nexora NX-Core 8-core, 4 efficiency + 4 performance' },
      { label: 'Memory', value: '16 GB LPDDR5X' },
      { label: 'Storage', value: '512 GB NVMe SSD' },
      { label: 'Battery', value: '62 Wh — up to 18 h video' },
      { label: 'Weight', value: '1.1 kg' },
      { label: 'Ports', value: '2× Thunderbolt, USB-A, HDMI 2.1, headphone' },
    ],
    tags: ['laptop', 'ultrabook', 'oled', 'portable', 'work'],
    imageQueries: [
      'slim modern laptop open on minimal desk product photography',
      'thin ultrabook laptop side profile studio shot',
    ],
    reviews: [
      {
        author: 'Hannah B.',
        rating: 5,
        title: 'The writers laptop',
        body: 'Silent, cool, and the keyboard is honest-to-goodness good. The OLED makes my photo edits predictable. Battery genuinely covers my long-haul days.',
      },
      {
        author: 'Victor C.',
        rating: 4,
        title: 'Almost perfect',
        body: 'Would love 32 GB RAM as an option for heavy VM work, but for everything else — writing, coding, light design — it is flawless and the weight is a gift.',
      },
    ],
  },
  {
    name: 'Nexora Book Pro 15',
    slug: 'nexora-book-pro-15',
    brand: 'Nexora',
    categorySlug: 'computers',
    description:
      'The creator machine: NX-4 graphics with 8 GB of dedicated memory, a 15.6" 120 Hz display with 100% Adobe RGB coverage, and a vapor chamber that keeps sustained renders from throttling. It is still thin enough for a messenger bag at 1.7 kg.',
    basePrice: 1899,
    discountPercentage: 12,
    isFeatured: false,
    isTrending: true,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 9,
    lowStockThreshold: 3,
    specs: [
      { label: 'Display', value: '15.6" 3K IPS, 120 Hz, 500 nits, 100% Adobe RGB' },
      { label: 'Processor', value: 'Nexora NX-Core Pro 12-core' },
      { label: 'Graphics', value: 'Nexora NX-4 dedicated, 8 GB GDDR6' },
      { label: 'Memory', value: '32 GB DDR5' },
      { label: 'Storage', value: '1 TB NVMe SSD' },
      { label: 'Cooling', value: 'Dual vapor chamber' },
      { label: 'Weight', value: '1.7 kg' },
    ],
    tags: ['laptop', 'creator', 'graphics', 'render', 'video editing'],
    imageQueries: [
      'professional creator laptop with color display on desk studio',
      'powerful laptop with graphics render on screen product photo',
    ],
    reviews: [
      {
        author: 'Lena V.',
        rating: 5,
        title: '4K timeline, no stutters',
        body: 'Editing 4K multicam with effects and it barely spins the fans. Color work straight on the panel matches my calibrated reference monitor almost perfectly.',
      },
      {
        author: 'Andre J.',
        rating: 4,
        title: 'Power with a caveat',
        body: 'Renders 40% faster than my old machine. Under full load the fans are audible — expected in this class, but headphone users beware during long exports.',
      },
      {
        author: 'Miriam K.',
        rating: 5,
        title: 'Worth the stretch',
        body: 'Bought it for CAD and ML side projects. The 32 GB base memory means I stopped thinking about what is running. Screen is spectacular for texture work.',
      },
    ],
  },
  {
    name: 'Nexora Mini Studio',
    slug: 'nexora-mini-studio',
    brand: 'Nexora',
    categorySlug: 'computers',
    description:
      'A 1.2 L desktop that hides behind your monitor. NX-Core 8-core, 16 GB of memory and two Thunderbolt ports make it a quiet always-on home server or a tidy main machine for offices that hate cable clutter.',
    basePrice: 749,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 21,
    lowStockThreshold: 4,
    specs: [
      { label: 'Processor', value: 'Nexora NX-Core 8-core' },
      { label: 'Memory', value: '16 GB DDR5' },
      { label: 'Storage', value: '512 GB NVMe SSD' },
      { label: 'Ports', value: '2× Thunderbolt, 3× USB-A, 2× HDMI, Ethernet' },
      { label: 'Size', value: '1.2 L chassis, VESA mountable' },
    ],
    tags: ['desktop', 'mini pc', 'compact', 'home server', 'office'],
    imageQueries: [
      'small mini pc computer next to monitor on clean desk',
      'compact desktop computer cube studio product photography',
    ],
    reviews: [
      {
        author: 'Ravi D.',
        rating: 5,
        title: 'Desk clutter, solved',
        body: 'VESA-mounted behind the monitor — my desk is now just a screen and a keyboard. Handles my dev containers with headroom.',
      },
      {
        author: 'Elena P.',
        rating: 4,
        title: 'Great home server',
        body: 'Idles at 9 W, runs my media stack and backups silently. Only note: add your own storage if you have a big library, 512 GB fills fast.',
      },
    ],
  },
  {
    name: 'Halcyon Key 75 Mechanical Keyboard',
    slug: 'halcyon-key-75-mechanical-keyboard',
    brand: 'Halcyon',
    categorySlug: 'computers',
    description:
      'A gasket-mounted 75% board with pre-lubed linear switches, hot-swap sockets and a machined aluminum case. Tri-mode connectivity (2.4 GHz, Bluetooth, USB-C), south-facing RGB and double-shot keycaps that survive years of deadlines.',
    basePrice: 139,
    discountPercentage: 20,
    isFeatured: true,
    isTrending: true,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 64,
    lowStockThreshold: 10,
    specs: [
      { label: 'Layout', value: '75% (81 keys) gasket mount' },
      { label: 'Switches', value: 'Halcyon Silent Linear, hot-swappable' },
      { label: 'Keycaps', value: 'Double-shot PBT, subtle side print' },
      { label: 'Connectivity', value: '2.4 GHz dongle, Bluetooth ×3, USB-C' },
      { label: 'Battery', value: '4000 mAh, 6 weeks typical use' },
      { label: 'Case', value: 'CNC aluminum, 1.1 kg' },
    ],
    tags: ['keyboard', 'mechanical', 'wireless', 'hot-swap', 'desk', 'typing'],
    imageQueries: [
      'mechanical keyboard aluminum case product photography desk setup',
      'premium mechanical keyboard with warm backlight macro',
    ],
    reviews: [
      {
        author: 'Jonas E.',
        rating: 5,
        title: 'Typing feel is addictive',
        body: 'The gasket mount plus silent linears is the best stock feel I have tried. My open-office neighbors have stopped glaring since I retired my clicky board.',
      },
      {
        author: 'Alina S.',
        rating: 5,
        title: 'Battery life is absurd',
        body: 'Charged it once in two months. Swaps between my work Mac and home PC instantly with the 2.4 GHz dongle.',
      },
      {
        author: 'Bruno F.',
        rating: 4,
        title: 'Heavy in a good way',
        body: 'It does not move on the desk. Only complaint: the wireless dongle is easy to lose — I taped mine inside the case',
      },
    ],
  },
  {
    name: 'Halcyon Glide Ergo Mouse',
    slug: 'halcyon-glide-ergo-mouse',
    brand: 'Halcyon',
    categorySlug: 'computers',
    description:
      'A sculpted wireless mouse with a genuine 8000 DPI sensor, silent switches and a sculpted shape that keeps wrists neutral through long sessions. Weighs 79 g — enough heft to feel planted, light enough for quick flicks.',
    basePrice: 69,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 88,
    lowStockThreshold: 10,
    specs: [
      { label: 'Sensor', value: '8000 DPI optical, 1 ms polling' },
      { label: 'Buttons', value: '6, silent tactile switches' },
      { label: 'Connectivity', value: '2.4 GHz dongle + Bluetooth' },
      { label: 'Battery', value: '70 days, USB-C fast charge' },
      { label: 'Weight', value: '79 g' },
    ],
    tags: ['mouse', 'ergonomic', 'wireless', 'office', 'silent clicks'],
    imageQueries: [
      'ergonomic wireless mouse product photography minimal background',
      'sculpted computer mouse on desk next to keyboard',
    ],
    reviews: [
      {
        author: 'Clara N.',
        rating: 5,
        title: 'Wrist pain gone in a week',
        body: 'I switched from a flat mouse and the sculpted shape made an immediate difference. Silent clicks are a bonus in shared spaces.',
      },
      {
        author: 'Sam W.',
        rating: 4,
        title: 'Great, wish for more colors',
        body: 'Tracks flawlessly on every surface I tried, including glass. Would love a lighter shade so my desk did not look like a cockpit.',
      },
    ],
  },

  // ------------------------------------------------------- Phones & Tablets
  {
    name: 'Novaphone Aura 5G',
    slug: 'novaphone-aura-5g',
    brand: 'Novaphone',
    categorySlug: 'phones-tablets',
    description:
      'A flagship-killer with a 6.5" 120 Hz AMOLED, 256 GB of storage and a 5,000 mAh battery that comfortably clears a full day of heavy use. The 50 MP main camera has optical stabilization that makes evening street shots usable.',
    basePrice: 699,
    discountPercentage: 10,
    isFeatured: true,
    isTrending: false,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 27,
    lowStockThreshold: 6,
    specs: [
      { label: 'Display', value: '6.5" AMOLED, 120 Hz, 1300 nits peak' },
      { label: 'Storage', value: '256 GB UFS 3.1' },
      { label: 'Memory', value: '12 GB RAM' },
      { label: 'Camera', value: '50 MP OIS main + 12 MP ultrawide' },
      { label: 'Battery', value: '5000 mAh, 68 W wired, 15 W wireless' },
      { label: 'Durability', value: 'IP68, Gorilla glass front and back' },
    ],
    tags: ['smartphone', '5g', 'amoled', 'camera', 'battery'],
    imageQueries: [
      'modern flagship smartphone front and back product photography',
      'smartphone showing colorful abstract wallpaper studio shot',
    ],
    reviews: [
      {
        author: 'Diana G.',
        rating: 5,
        title: 'Flagship feel, sane price',
        body: 'Screen is stunning, battery ends my day at 30% with heavy use, and the camera nails city nights without the noise my old phone produced.',
      },
      {
        author: 'Ahmed R.',
        rating: 4,
        title: 'Almost no compromises',
        body: 'Fast, clean software with only the apps I want. The speaker is merely good — fine for podcasts, not for music lovers.',
      },
      {
        author: 'Fiona L.',
        rating: 5,
        title: 'Two-day battery, really',
        body: 'Light-use weekends stretch to two days. 68 W charging means a 15-minute top-up before going out covers the evening.',
      },
    ],
  },
  {
    name: 'Novaphone Aura Lite',
    slug: 'novaphone-aura-lite',
    brand: 'Novaphone',
    categorySlug: 'phones-tablets',
    description:
      'The sensible pick: the same clean software, a 90 Hz AMOLED, 128 GB and a battery that just refuses to die. Perfect first smartphone or a reliable second device.',
    basePrice: 399,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 61,
    lowStockThreshold: 8,
    specs: [
      { label: 'Display', value: '6.2" AMOLED, 90 Hz' },
      { label: 'Storage', value: '128 GB' },
      { label: 'Memory', value: '8 GB RAM' },
      { label: 'Camera', value: '48 MP main' },
      { label: 'Battery', value: '5000 mAh, 33 W wired' },
    ],
    tags: ['smartphone', 'budget', 'battery', 'everyday'],
    imageQueries: [
      'affordable modern smartphone in hand product photography bright',
      'smartphone minimal design studio product shot',
    ],
    reviews: [
      {
        author: 'Marco B.',
        rating: 4,
        title: 'Does everything well',
        body: 'Bought for my daughter — smooth, good photos in daylight, and the battery outlasts her TikTok habit. No complaints at this price.',
      },
      {
        author: 'Yuki T.',
        rating: 5,
        title: 'Great backup phone',
        body: 'Use it as a travel SIM phone. Light, fast enough for maps and banking, and it survived a week of backpacking.',
      },
    ],
  },
  {
    name: 'Kiro Slate 8 Tablet',
    slug: 'kiro-slate-8-tablet',
    brand: 'Kiro',
    categorySlug: 'phones-tablets',
    description:
      'An 11" 2.4K tablet with quad speakers and a laminated display that makes drawing and reading feel native. 128 GB of storage, a magnetic keyboard edge and pen support make it a genuine laptop companion rather than a video toy.',
    basePrice: 429,
    discountPercentage: 15,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: true,
    stockQuantity: 33,
    lowStockThreshold: 6,
    specs: [
      { label: 'Display', value: '11" 2.4K laminated, 120 Hz, pen support' },
      { label: 'Storage', value: '128 GB' },
      { label: 'Speakers', value: 'Quad, Dolby-tuned' },
      { label: 'Battery', value: '8000 mAh — 12 h video' },
      { label: 'Extras', value: 'Magnetic keyboard support, USB-C 45 W' },
    ],
    tags: ['tablet', 'drawing', 'reading', 'stylus', 'student'],
    imageQueries: [
      'modern tablet with stylus pen product photography desk',
      'tablet showing drawing app with stylus in hand',
    ],
    reviews: [
      {
        author: 'Nora F.',
        rating: 5,
        title: 'Sketching delight',
        body: 'The laminated screen plus the Slate Pen is the closest to paper I have used under $500. Quad speakers make lectures actually audible.',
      },
      {
        author: 'Tobias K.',
        rating: 4,
        title: 'Almost a laptop',
        body: 'With the keyboard it covers 80% of my travel work. Multi-window is decent; heavy spreadsheets still send me back to the laptop.',
      },
    ],
  },
  {
    name: 'Kiro Slate Pen',
    slug: 'kiro-slate-pen',
    brand: 'Kiro',
    categorySlug: 'phones-tablets',
    description:
      '4,096 pressure levels, tilt support and 350 hours of battery per charge. The matte ceramic tip keeps the glide controlled, and the magnetic dock snaps to the tablet edge so it never walks away.',
    basePrice: 59,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 74,
    lowStockThreshold: 10,
    specs: [
      { label: 'Pressure levels', value: '4096, tilt sensitive' },
      { label: 'Battery', value: '350 h per charge, USB-C' },
      { label: 'Tip', value: 'Matte ceramic, replaceable' },
      { label: 'Extras', value: 'Magnetic dock, two side buttons' },
    ],
    tags: ['stylus', 'pen', 'tablet', 'drawing', 'accessory'],
    imageQueries: [
      'stylus pen for tablet close-up product photography',
      'drawing stylus on tablet screen macro shot',
    ],
    reviews: [
      {
        author: 'Iris M.',
        rating: 5,
        title: 'Cheap, precise',
        body: 'Zero perceptible lag on the Slate 8, and pressure control in sketching apps is smooth from hairline to full press.',
      },
    ],
  },

  // ------------------------------------------------------------ Wearables
  {
    name: 'Kiro Pulse Watch 2',
    slug: 'kiro-pulse-watch-2',
    brand: 'Kiro',
    categorySlug: 'wearables',
    description:
      'A smartwatch with priorities straight: a bright always-on AMOLED, dual-band GPS that locks in seconds, 14-day battery, and health tracking (HR, SpO2, sleep, stress) that does not nag. Works with both major phone platforms.',
    basePrice: 229,
    discountPercentage: 18,
    isFeatured: true,
    isTrending: true,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 47,
    lowStockThreshold: 8,
    specs: [
      { label: 'Display', value: '1.43" AMOLED, always-on, sapphire glass' },
      { label: 'GPS', value: 'Dual-band, 5 systems' },
      { label: 'Battery', value: '14 days typical, 30 h with continuous GPS' },
      { label: 'Health', value: 'Heart rate, SpO2, sleep staging, stress' },
      { label: 'Water resistance', value: '5 ATM' },
    ],
    tags: ['smartwatch', 'gps', 'fitness', 'running', 'sleep tracking'],
    imageQueries: [
      'smartwatch on wrist showing fitness rings product photography',
      'modern smartwatch with sport band outdoor close up',
    ],
    reviews: [
      {
        author: 'Leo A.',
        rating: 5,
        title: 'Marathon training, sorted',
        body: 'GPS trace under trees is finally accurate. Two weeks per charge means I stopped packing a watch charger for trips.',
      },
      {
        author: 'Maya D.',
        rating: 4,
        title: 'Sleep data that helps',
        body: 'The sleep staging actually matched how I felt, and the gentle morning readiness score is useful without being preachy.',
      },
      {
        author: 'Chris E.',
        rating: 5,
        title: 'Best value watch',
        body: 'Compared it to my partner\'s flagship watch — the Pulse does everything I need at half the price, with 5× the battery.',
      },
    ],
  },
  {
    name: 'Kiro Pulse Band Mini',
    slug: 'kiro-pulse-band-mini',
    brand: 'Kiro',
    categorySlug: 'wearables',
    description:
      'The featherweight tracker: 21 days of battery, step/sleep/heart tracking, and a crisp AMOLED strip in a 23 g band. Screens notifications quietly and never asks for attention.',
    basePrice: 79,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 96,
    lowStockThreshold: 12,
    specs: [
      { label: 'Display', value: '1.1" AMOLED' },
      { label: 'Battery', value: '21 days typical' },
      { label: 'Tracking', value: 'Steps, sleep, heart rate, 30 sport modes' },
      { label: 'Weight', value: '23 g' },
    ],
    tags: ['fitness band', 'tracker', 'lightweight', 'sleep', 'budget'],
    imageQueries: [
      'slim fitness tracker band on wrist product photography',
      'fitness band with heart rate display close-up',
    ],
    reviews: [
      {
        author: 'Anya V.',
        rating: 5,
        title: 'Invisible on the wrist',
        body: 'I forget I am wearing it, which is the highest praise for a tracker. Charged it once since it arrived three weeks ago.',
      },
    ],
  },
  {
    name: 'Kiro Arc Smart Ring',
    slug: 'kiro-arc-smart-ring',
    brand: 'Kiro',
    categorySlug: 'wearables',
    description:
      'A titanium ring that tracks sleep, readiness and recovery without a screen in sight. Seven-day battery in 2.4 g, water resistant to 100 m, and a monthly report that reads like a coach who respects your time.',
    basePrice: 269,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: true,
    stockQuantity: 25,
    lowStockThreshold: 5,
    specs: [
      { label: 'Material', value: 'Aerospace titanium, PVD coating' },
      { label: 'Battery', value: '7 days' },
      { label: 'Sensors', value: 'HR, HRV, SpO2, skin temperature' },
      { label: 'Water resistance', value: '100 m' },
      { label: 'Weight', value: '2.4 g' },
    ],
    tags: ['smart ring', 'sleep', 'recovery', 'titanium', 'health'],
    imageQueries: [
      'titanium smart ring on finger close-up product photography',
      'smart health ring on wooden surface macro',
    ],
    reviews: [
      {
        author: 'Stefan H.',
        rating: 5,
        title: 'Screens off, data on',
        body: 'Wearing a ring instead of a watch at night fixed my sleep hygiene. The readiness score has been scarily consistent with how I actually feel.',
      },
      {
        author: 'Rita S.',
        rating: 4,
        title: 'Size kit matters',
        body: 'Order with the sizing kit if you can. Once fitted, it disappears. Battery is more like 5 days for me, still fine.',
      },
    ],
  },
  {
    name: 'Kiro Volt Active Watch X',
    slug: 'kiro-volt-active-watch-x',
    brand: 'Kiro',
    categorySlug: 'wearables',
    description:
      'The rugged one: 10 ATM, military-grade casing, a 60-day battery in expedition mode and a barometric altimeter for trail days. The transflective display is readable in direct sun without a backlight.',
    basePrice: 159,
    discountPercentage: 10,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 38,
    lowStockThreshold: 6,
    specs: [
      { label: 'Display', value: '1.3" transflective MIP, sunlight readable' },
      { label: 'Battery', value: '18 days smart mode, 60 days expedition' },
      { label: 'Sensors', value: 'GPS, barometric altimeter, compass' },
      { label: 'Water resistance', value: '10 ATM' },
    ],
    tags: ['smartwatch', 'rugged', 'hiking', 'outdoor', 'battery'],
    imageQueries: [
      'rugged outdoor smartwatch on mountain trail product photography',
      'tough sports watch close up outdoors',
    ],
    reviews: [
      {
        author: 'Gustav L.',
        rating: 5,
        title: 'Trail-tested',
        body: 'Three multi-day hikes including a river crossing — zero issues. The altimeter matched the trail markers all the way up.',
      },
    ],
  },

  // ------------------------------------------------------------- Cameras
  {
    name: 'Lumenor M2 Mirrorless Camera',
    slug: 'lumenor-m2-mirrorless',
    brand: 'Lumenor',
    categorySlug: 'cameras',
    description:
      'A 33 MP APS-C body with 5-axis IBIS, 4K/60 10-bit internal and weather sealing at 512 g. The twin-dial control scheme puts exposure where your fingers already are. Dual UHS-II slots mean no ceremony at paid shoots.',
    basePrice: 1249,
    discountPercentage: 10,
    isFeatured: true,
    isTrending: true,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 7,
    lowStockThreshold: 3,
    specs: [
      { label: 'Sensor', value: '33 MP APS-C BSI' },
      { label: 'Stabilization', value: '5-axis IBIS, 6.5 stops' },
      { label: 'Video', value: '4K/60 10-bit 4:2:2 internal, F-log2' },
      { label: 'Viewfinder', value: '3.68M-dot OLED, 120 Hz refresh' },
      { label: 'Storage', value: 'Dual UHS-II SD' },
      { label: 'Weight', value: '512 g with battery' },
    ],
    tags: ['camera', 'mirrorless', 'photography', 'video', 'ibs'],
    imageQueries: [
      'professional mirrorless camera with lens product photography studio',
      'black mirrorless camera held by photographer outdoor',
    ],
    reviews: [
      {
        author: 'Theo M.',
        rating: 5,
        title: 'Client work approved',
        body: 'IBIS plus fast primes means I hand-hold evening receptions without flash. Files have gorgeous tonal range for skin.',
      },
      {
        author: 'Wren J.',
        rating: 5,
        title: 'Upgrade justified',
        body: 'Coming from an older body, the AF tracking in low light is night-and-day. Battery gets me ~700 shots, carry a spare for weddings.',
      },
    ],
  },
  {
    name: 'Lumenor Pocket 4K',
    slug: 'lumenor-pocket-4k',
    brand: 'Lumenor',
    categorySlug: 'cameras',
    description:
      'A genuine pocket cinema camera: 4K/60 in 10-bit, a flip screen for framing, and built-in ND filters that make run-and-gun shooting look deliberate. 285 g with a day of battery from a USB-C power bank.',
    basePrice: 549,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 16,
    lowStockThreshold: 4,
    specs: [
      { label: 'Sensor', value: '20 MP 1" stacked' },
      { label: 'Video', value: '4K/60 10-bit, built-in ND (2–4 stops)' },
      { label: 'Screen', value: '3" flip-out touchscreen' },
      { label: 'Audio', value: '3.5 mm mic in, 16-bit internal' },
      { label: 'Weight', value: '285 g' },
    ],
    tags: ['camera', 'vlogging', '4k', 'compact', 'video'],
    imageQueries: [
      'compact vlogging camera with flip screen product photography',
      'small 4k pocket camera in hand close-up',
    ],
    reviews: [
      {
        author: 'Kai O.',
        rating: 5,
        title: 'The built-in NDs!',
        body: 'Walking from indoors to noon sun without swapping filters is a small revolution for my street food videos.',
      },
      {
        author: 'Bianca R.',
        rating: 4,
        title: 'Best grab-and-go',
        body: 'Slips in a jacket pocket, ready in two seconds. Low light is good for the size but not magic — light it if you can.',
      },
    ],
  },
  {
    name: 'Lumenor Drift Mini Drone',
    slug: 'lumenor-drift-mini-drone',
    brand: 'Lumenor',
    categorySlug: 'cameras',
    description:
      'A 249 g drone that dodges registration in most regions. 4K/60 with EIS, 34 minutes of flight, obstacle sensing forward and down, and a folded size that genuinely fits a coat pocket. Quiet rotors keep neighbors friendly.',
    basePrice: 649,
    discountPercentage: 12,
    isFeatured: false,
    isTrending: true,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 12,
    lowStockThreshold: 4,
    specs: [
      { label: 'Camera', value: '4K/60, 1/1.3" sensor, EIS' },
      { label: 'Flight time', value: '34 min per battery' },
      { label: 'Weight', value: '249 g' },
      { label: 'Obstacle sensing', value: 'Forward + downward' },
      { label: 'Range', value: '10 km transmission' },
    ],
    tags: ['drone', 'aerial', '4k', 'travel', 'compact'],
    imageQueries: [
      'compact folding mini drone flying product photography',
      'small camera drone on rock outdoor sunset',
    ],
    reviews: [
      {
        author: 'Erik N.',
        rating: 5,
        title: 'Travel drone of choice',
        body: 'Under 250 g means I stopped dreading registration paperwork. Flight time is honest at about 30 minutes in calm air.',
      },
      {
        author: 'Sana Q.',
        rating: 4,
        title: 'Steady footage',
        body: 'Wind handling above the treeline is respectable for the size. Just remember the obstacle sensing only faces forward and down.',
      },
    ],
  },
  {
    name: 'Lumenor Glass 33 f/1.4',
    slug: 'lumenor-glass-33-f1-4',
    brand: 'Lumenor',
    categorySlug: 'cameras',
    description:
      'A fast 50 mm-equivalent prime with clinical sharpness from f/2 and character at f/1.4. Linear-focus motor for silent video AF, weather-sealed mount, and an aperture ring with detents that shooters love.',
    basePrice: 329,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 19,
    lowStockThreshold: 4,
    specs: [
      { label: 'Focal length', value: '33 mm (≈50 mm full-frame eq.)' },
      { label: 'Aperture', value: 'f/1.4–f/16, 9 blades' },
      { label: 'Focus', value: 'Linear STM, silent' },
      { label: 'Filter', value: '58 mm' },
      { label: 'Weight', value: '360 g' },
    ],
    tags: ['lens', 'prime', 'portrait', 'low light', 'glass'],
    imageQueries: [
      'camera prime lens product photography black background',
      'portrait lens on mirrorless camera close-up',
    ],
    reviews: [
      {
        author: 'Omar D.',
        rating: 5,
        title: 'The people lens',
        body: 'Bokeh is smooth, eyes pop at f/1.8, and the aperture ring makes shooting fully manual a joy. My most-mounted lens now.',
      },
    ],
  },

  // -------------------------------------------------------------- Gaming
  {
    name: 'Volt Deck Go Handheld',
    slug: 'volt-deck-go-handheld',
    brand: 'Volt',
    categorySlug: 'gaming',
    description:
      'A Windows handheld done right: 7" 120 Hz VRR display, 512 GB NVMe, hall-effect sticks with no drift ever, and a 50 Wh battery that turns a two-hour commute into a boss fight. Dock it to a monitor for desktop mode.',
    basePrice: 449,
    discountPercentage: 5,
    isFeatured: true,
    isTrending: true,
    isBestSeller: false,
    isNewArrival: true,
    stockQuantity: 14,
    lowStockThreshold: 4,
    specs: [
      { label: 'Display', value: '7" IPS, 120 Hz VRR, 500 nits' },
      { label: 'Storage', value: '512 GB NVMe, 2230 slot free' },
      { label: 'Controls', value: 'Hall-effect sticks + triggers, 2 back paddles' },
      { label: 'Battery', value: '50 Wh — 2 h AAA / 6 h indies' },
      { label: 'Extras', value: 'USB-C dock with DisplayPort' },
    ],
    tags: ['gaming', 'handheld', 'pc gaming', 'portable', 'steam'],
    imageQueries: [
      'handheld gaming pc console product photography neon lighting',
      'portable gaming handheld device held in hands close-up',
    ],
    reviews: [
      {
        author: 'Felix G.',
        rating: 5,
        title: 'Couch PC gaming',
        body: 'Hall-effect sticks alone justify it — no drift after four months of daily play. VRR makes 45 fps feel smooth on older titles.',
      },
      {
        author: 'Nina C.',
        rating: 4,
        title: 'Great, bring a charger',
        body: 'Indies run forever; big AAA releases about 2 hours. The suspend feature means battery life matters less in practice.',
      },
      {
        author: 'Aron P.',
        rating: 5,
        title: 'Docked, it is a PC',
        body: 'Hooked to my monitor with keyboard + mouse — a full desktop for emails, then evening games in handheld mode. One device, zero fuss.',
      },
    ],
  },
  {
    name: 'Volt Pad Pro Controller',
    slug: 'volt-pad-pro-controller',
    brand: 'Volt',
    categorySlug: 'gaming',
    description:
      'A pro controller with hall-effect everything, adjustable triggers, four remappable back buttons and a 40-hour battery. The rubberized grips stay dry through ranked anxiety. USB-C wired mode drops latency to 1 ms.',
    basePrice: 79,
    discountPercentage: 15,
    isFeatured: false,
    isTrending: false,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 58,
    lowStockThreshold: 8,
    specs: [
      { label: 'Sticks / triggers', value: 'Hall effect, trigger stops' },
      { label: 'Buttons', value: '4 remappable back paddles' },
      { label: 'Battery', value: '40 h, USB-C' },
      { label: 'Latency', value: '1 ms wired, 4 ms 2.4 GHz' },
    ],
    tags: ['controller', 'gaming', 'hall effect', 'pro', 'wireless'],
    imageQueries: [
      'pro gaming controller product photography neon background',
      'wireless gamepad controller on desk close-up',
    ],
    reviews: [
      {
        author: 'Luca S.',
        rating: 5,
        title: 'Zero drift, zero regrets',
        body: 'Third controller I tried this year and the first with genuinely good stock sticks. Back paddles mapped to jump/slide changed my ranked games.',
      },
      {
        author: 'Emma T.',
        rating: 4,
        title: 'Excellent value',
        body: 'Feels like controllers twice the price. D-pad is slightly stiff for fighting games but perfect for platformers.',
      },
    ],
  },
  {
    name: 'Volt Arc Lite Gaming Headset',
    slug: 'volt-arc-lite-gaming-headset',
    brand: 'Volt',
    categorySlug: 'gaming',
    description:
      'A sub-$100 gaming headset without the usual compromises: 50 mm drivers, convincing 7.1 spatial audio, a flip-to-mute boom mic your teammates stop asking you to fix, and 300 g of comfort for marathon sessions. Works wired or wireless.',
    basePrice: 89,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 71,
    lowStockThreshold: 10,
    specs: [
      { label: 'Driver', value: '50 mm neodymium' },
      { label: 'Audio', value: '7.1 virtual surround' },
      { label: 'Microphone', value: 'Detachable boom, flip-to-mute' },
      { label: 'Battery', value: '35 h wireless, 3.5 mm wired mode' },
      { label: 'Weight', value: '300 g' },
    ],
    tags: ['gaming', 'headset', 'microphone', 'wireless', 'budget', 'surround'],
    imageQueries: [
      'gaming headset with microphone product photography rgb',
      'black gaming headphones with boom mic on stand close-up',
    ],
    reviews: [
      {
        author: 'Dmitri V.',
        rating: 5,
        title: 'Footsteps, located',
        body: 'Spatial audio is accurate enough that I stopped complaining about sound direction. Mic sounds clean with no processing fiddling.',
      },
      {
        author: 'Hanna K.',
        rating: 4,
        title: 'Comfortable for long raids',
        body: 'Five-hour sessions, no ear crush. Wireless battery easily outlasts a week of evening play.',
      },
    ],
  },
  {
    name: 'Halcyon Key 65 TKL Keyboard',
    slug: 'halcyon-key-65-tkl',
    brand: 'Halcyon',
    categorySlug: 'gaming',
    description:
      'The Key 75\'s compact sibling: 65% layout, gasket mount, hot-swap and a 1000 Hz polling rate over the 2.4 GHz dongle. Linear fast switches with a shortened actuation point give you a measurable edge without the clicky drama.',
    basePrice: 119,
    discountPercentage: 10,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 44,
    lowStockThreshold: 8,
    specs: [
      { label: 'Layout', value: '65% (68 keys) gasket mount' },
      { label: 'Switches', value: 'Halcyon Speed Linear, hot-swappable' },
      { label: 'Polling', value: '1000 Hz (2.4 GHz), USB-C wired' },
      { label: 'Battery', value: '3600 mAh' },
    ],
    tags: ['keyboard', 'gaming', 'tkl', 'fast switches', 'wireless'],
    imageQueries: [
      'compact tkl mechanical keyboard gaming setup product photo',
      'small mechanical keyboard with rgb on desk dark',
    ],
    reviews: [
      {
        author: 'Viktor J.',
        rating: 5,
        title: 'Aim improved, honestly',
        body: 'Fast switches plus 1000 Hz polling made a small but real difference in tracking. Also types beautifully for work — rare combo.',
      },
    ],
  },

  // ----------------------------------------------------- Smart Home & Living
  {
    name: 'Ember Roast Coffee Maker',
    slug: 'ember-roast-coffee-maker',
    brand: 'Ember',
    categorySlug: 'smart-living',
    description:
      'A precision pour-over machine that holds ±0.5 °C across the whole brew, pulses the bloom automatically and remembers your curves for three roasts. The glass carafe doubles as a server, and the app is optional, not required.',
    basePrice: 189,
    discountPercentage: 0,
    isFeatured: true,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 26,
    lowStockThreshold: 5,
    specs: [
      { label: 'Brew control', value: 'PID ±0.5 °C, programmable pulse curves' },
      { label: 'Capacity', value: '0.6 L, 1–4 cups' },
      { label: 'Profiles', value: '3 saved roast profiles' },
      { label: 'App', value: 'Optional Bluetooth companion' },
    ],
    tags: ['coffee', 'kitchen', 'pour over', 'smart home', 'morning ritual'],
    imageQueries: [
      'precision pour over coffee maker on kitchen counter product photography',
      'modern coffee brewing machine with glass carafe minimal kitchen',
    ],
    reviews: [
      {
        author: 'Laura B.',
        rating: 5,
        title: 'Café quality, no barista',
        body: 'Same beans, same grind, dramatically better cup — the temperature stability is real. Saturday mornings have improved measurably.',
      },
      {
        author: 'Noah W.',
        rating: 4,
        title: 'Beautiful little machine',
        body: 'Brews a genuinely repeatable cup. The carafe is small for guests; fine for two people who like good coffee.',
      },
    ],
  },
  {
    name: 'Loam Smart Planter',
    slug: 'loam-smart-planter',
    brand: 'Loam',
    categorySlug: 'smart-living',
    description:
      'A self-watering planter with a 3 L reservoir and sensors that actually know when your plant is thirsty — not just a timer. The app tells you light levels too, so that moody fiddle-leaf finally gets honest feedback.',
    basePrice: 79,
    discountPercentage: 25,
    isFeatured: false,
    isTrending: true,
    isBestSeller: false,
    isNewArrival: true,
    stockQuantity: 52,
    lowStockThreshold: 8,
    specs: [
      { label: 'Reservoir', value: '3 L — up to 4 weeks unattended' },
      { label: 'Sensors', value: 'Soil moisture, light, temperature' },
      { label: 'Size', value: '18 cm diameter, fits most nursery pots' },
      { label: 'App', value: 'Plant profiles with honest light readings' },
    ],
    tags: ['planter', 'plants', 'smart home', 'self-watering', 'apartment'],
    imageQueries: [
      'self watering smart planter with green plant product photography',
      'modern white planter pot with houseplant on shelf',
    ],
    reviews: [
      {
        author: 'Zoe A.',
        rating: 5,
        title: 'My basil survives vacations now',
        body: 'Three weeks away, came back to thriving basil. The light meter also explained why my monstera was sulking — it was not me, it was the corner.',
      },
      {
        author: 'Ian F.',
        rating: 4,
        title: 'Clever little thing',
        body: 'Refill reminders are accurate. Wish the reservoir window were bigger so I could see the level without the app.',
      },
    ],
  },
  {
    name: 'Halide Duo Smart Bulbs',
    slug: 'halide-duo-smart-bulbs',
    brand: 'Halide',
    categorySlug: 'smart-living',
    description:
      'A two-pack of full-spectrum bulbs with proper warm-dim behavior (2700K→1800K as you dim) and 1100 lumens each. Works with every major ecosystem, no hub required, and keeps working locally if the internet quits.',
    basePrice: 49,
    discountPercentage: 0,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 140,
    lowStockThreshold: 20,
    specs: [
      { label: 'Brightness', value: '1100 lumens each, 2700–6500 K' },
      { label: 'Warm dim', value: '2700K → 1800K candlelight curve' },
      { label: 'Ecosystems', value: 'Matter compatible, no hub' },
      { label: 'Extras', value: 'Local control without internet' },
    ],
    tags: ['smart bulbs', 'lighting', 'matter', 'smart home', 'two pack'],
    imageQueries: [
      'warm glowing smart light bulb in lamp evening interior',
      'smart home light bulb product photography minimal',
    ],
    reviews: [
      {
        author: 'Paul H.',
        rating: 5,
        title: 'The warm dim is everything',
        body: 'Finally bulbs that dim to candlelight instead of sterile gray. Local control means the room still works when the router sulks.',
      },
    ],
  },
  {
    name: 'Anchor Desk Riser',
    slug: 'anchor-desk-riser',
    brand: 'Anchor',
    categorySlug: 'smart-living',
    description:
      'A solid walnut and steel riser that turns any desk into a sit-stand one. Gas-spring assist moves 15 kg with two fingers, and the shelf surface takes a monitor plus laptop without wobble at full height.',
    basePrice: 99,
    discountPercentage: 20,
    isFeatured: false,
    isTrending: false,
    isBestSeller: false,
    isNewArrival: false,
    stockQuantity: 46,
    lowStockThreshold: 8,
    specs: [
      { label: 'Load', value: 'Up to 15 kg' },
      { label: 'Height range', value: '6–40 cm, gas spring assist' },
      { label: 'Surface', value: 'Solid walnut veneer, 76 × 40 cm' },
      { label: 'Weight', value: '7.8 kg' },
    ],
    tags: ['desk', 'standing desk', 'ergonomics', 'office', 'walnut'],
    imageQueries: [
      'wooden standing desk riser with monitor on it product photo',
      'sit stand desk converter in home office with laptop',
    ],
    reviews: [
      {
        author: 'Georgia M.',
        rating: 5,
        title: 'Saved my back and my lease',
        body: 'No need to replace the rented desk. The gas spring makes height changes effortless, so I actually stand for afternoon calls.',
      },
      {
        author: 'Rob T.',
        rating: 4,
        title: 'Sturdy and handsome',
        body: 'Zero wobble with a 27" monitor. The walnut top looks way above its price. A little heavy to move rooms — but that is the point.',
      },
    ],
  },
  {
    name: 'Cityfold Commuter Pack 20L',
    slug: 'cityfold-commuter-pack-20l',
    brand: 'Cityfold',
    categorySlug: 'smart-living',
    description:
      'A 20 L commuter backpack cut from recycled ballistic nylon, with a false-bottom laptop sleeve (16"), a magnetic quick-access pocket for transit cards, and a luggage pass-through. Water-resistant zips shrug off city rain without a cover.',
    basePrice: 129,
    discountPercentage: 15,
    isFeatured: true,
    isTrending: false,
    isBestSeller: true,
    isNewArrival: false,
    stockQuantity: 68,
    lowStockThreshold: 10,
    specs: [
      { label: 'Capacity', value: '20 L, expandable to 24 L' },
      { label: 'Laptop', value: 'Suspended 16" sleeve' },
      { label: 'Material', value: 'Recycled ballistic nylon, DWR' },
      { label: 'Extras', value: 'Luggage pass-through, magnetic side pocket' },
      { label: 'Weight', value: '890 g' },
    ],
    tags: ['backpack', 'commuter', 'laptop', 'travel', 'everyday carry'],
    imageQueries: [
      'minimal commuter backpack product photography city',
      'black laptop backpack on subway platform urban style',
    ],
    reviews: [
      {
        author: 'Chloe D.',
        rating: 5,
        title: 'The pocket layout is genius',
        body: 'Magnetic side pocket swallows my transit card without fumbling at gates. The suspended laptop sleeve survived my bicycle commute test.',
      },
      {
        author: 'Kenji Y.',
        rating: 5,
        title: 'Carries like a dream',
        body: 'Straps are properly ergonomic. I carry a laptop, camera and lunch daily — no shoulder complaints after a year.',
      },
      {
        author: 'Marta V.',
        rating: 4,
        title: 'Nearly perfect',
        body: 'Water resistance held through a proper downpour. Would like a brighter interior lining; black-on-black makes small items vanish.',
      },
    ],
  },
];
