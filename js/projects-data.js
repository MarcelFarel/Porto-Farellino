/**
 * Portfolio Featured Projects Dataset — Farellino Audric
 * 4 Core Projects: Kasir DinoPlay, AudricTracker, cryPIto, and LogiMart Data Engineering.
 */

export const PROJECTS = [
  {
    id: 'kasir-dinoplay',
    index: '01',
    title: 'Kasir DinoPlay',
    shortTitle: 'KASIR DINOPLAY',
    category: 'Offline-First POS · Production',
    categories: ['offline-first', 'full-stack'],
    year: '2025 – Present',
    badge: 'LIVE · 3 BRANCHES',
    summary:
      'Offline-first point-of-sale, ride-timer, voucher redemption, and Bluetooth thermal receipt printing system deployed live across 3 shopping mall branches.',
    problem:
      'High-traffic mall amusement rides frequently suffer from unstable mall Wi-Fi, causing cloud-only POS systems to stall queues and drop session logs.',
    architecture:
      'Built an offline-first local state engine wrapped with Capacitor 6 for native Android Bluetooth ESC/POS thermal printing, automatic background sync to Supabase PostgreSQL, and web admin deployment on Vercel.',
    highlights: [
      'Live daily production across 3 shopping mall branches',
      'Direct Bluetooth thermal receipt printing via Capacitor 6 bridge',
      'Integrated ride-timer tracking & multi-tier voucher redemption',
      'Deterministic offline queue syncing cleanly to Supabase when reconnected',
    ],
    metrics: [
      { label: 'Deployment', value: '3 Mall Branches' },
      { label: 'Mode', value: 'Offline-First' },
      { label: 'Hardware', value: 'BT Thermal POS' },
    ],
    stack: ['Vanilla JS', 'Capacitor 6', 'Supabase', 'Vercel'],
    repoLabel: 'Private Production Repo',
    links: {
      github: null,
      live: null,
    },
    image: 'assets/projects/kasir-dinoplay.jpg',
    imageAlt: 'Kasir DinoPlay offline-first desktop POS interface with RPP02N Bluetooth thermal printer and companion 3-branch mobile owner dashboard',
    visualTheme: 'pos',
  },
  {
    id: 'audric-tracker',
    index: '02',
    title: 'AudricTracker',
    shortTitle: 'AUDRICTRACKER',
    category: 'Mobile App · Offline-First & AI',
    categories: ['offline-first', 'data-ai'],
    year: '2026',
    badge: 'FLUTTER + AI',
    summary:
      'Offline-first personal nutrition & calorie tracker featuring AI food photo analysis and privacy-first local-only image storage.',
    problem:
      'Most nutrition apps lock users behind slow cloud uploads, expose personal meal photos to remote buckets, and break without an active internet connection.',
    architecture:
      'Engineered a local-first SQLite relational store in Flutter for instant meal logging and macro aggregation, keeping all food photos strictly on-device while selectively invoking OpenRouter AI vision endpoints and syncing lightweight structured metrics via Supabase.',
    highlights: [
      'Local-only photo storage preserving privacy and instant gallery access',
      'Structured SQLite schema for daily macro, calorie, and streak queries',
      'AI-assisted meal estimation via OpenRouter AI vision models',
      'Background structured metric sync backed by Supabase',
    ],
    metrics: [
      { label: 'Storage', value: 'Local SQLite' },
      { label: 'Privacy', value: 'On-Device Photos' },
      { label: 'Intelligence', value: 'OpenRouter AI' },
    ],
    stack: ['Flutter', 'SQLite', 'Supabase', 'OpenRouter AI'],
    repoLabel: 'View on GitHub',
    links: {
      github: 'https://github.com/MarcelFarel/audric-tracker',
      live: null,
    },
    image: 'assets/projects/audric-tracker.jpg',
    imageAlt: 'AudricTracker Flutter mobile app showing Hari Ini intraday calorie chart, WHO macro & micronutrient alerts, Riwayat 7-day trend, and app icon',
    visualTheme: 'tracker',
  },
  {
    id: 'crypito-web',
    index: '03',
    title: 'cryPIto',
    shortTitle: 'CRYPITO',
    category: 'Full-Stack Web · Crypto Platform',
    categories: ['full-stack'],
    year: '2026',
    badge: 'GITHUB · WEB APP',
    summary:
      'Multi-page cryptocurrency market showcase and user onboarding web platform featuring asset discovery views and a custom multi-rule client-side validation engine.',
    problem:
      'Crypto onboarding flows often suffer from cluttered market navigation, inconsistent responsive layouts, and poor form validation feedback across devices.',
    architecture:
      'Structured a modular multi-page vanilla web application (Home, Cryptocurrency Market covering BTC/ETH/SOL/ADA/DOGE/SUI/TRX/USDT/USDC, Benefits, Learn More, and Register) powered by a zero-dependency JavaScript validator enforcing username, email, phone, country, password complexity, and consent rules.',
    highlights: [
      'Dedicated Cryptocurrency Market showcase tracking 9 major digital assets',
      'Modular 5-page architecture with custom responsive CSS per view',
      'Zero-dependency JS validation engine with real-time field error feedback',
      'Clean semantic HTML5 & accessible interactive onboarding workflow',
    ],
    metrics: [
      { label: 'Pages', value: '5 Modular Views' },
      { label: 'Assets', value: '9 Crypto Coins' },
      { label: 'Validation', value: '6-Rule JS Engine' },
    ],
    stack: ['HTML5', 'CSS3', 'Vanilla JS', 'GitHub'],
    repoLabel: 'View on GitHub',
    links: {
      github: 'https://github.com/MarcelFarel/cryPIto-Project-Web-Project-',
      live: null,
    },
    image: 'assets/projects/crypito.jpg',
    imageAlt: 'cryPIto Cryptocurrency Market live web interface showing Bitcoin, Ethereum, Cardano, and Solana cards',
    visualTheme: 'crypto',
  },
  {
    id: 'logimart-data-engineering',
    index: '04',
    title: 'Data Engineering',
    shortTitle: 'DATA ENGINEERING',
    category: 'ETL & BI · LogiMart Retail Warehouse',
    categories: ['data-ai'],
    year: '2026',
    badge: 'STAR SCHEMA ETL',
    summary:
      'End-to-end retail data warehouse pipeline (Pentaho Star Schema ETL + MySQL OLAP) powering an executive Power BI sales dashboard across 1,000 transactions ($322.97K revenue).',
    problem:
      'Raw supermarket transactional CSV logs across 3 cities (Naypyitaw, Yangon, Mandalay) are flat and unnormalized, making branch, product-line, and customer-segment BI analysis slow and error-prone.',
    architecture:
      'Orchestrated modular Pentaho Data Integration jobs (`Orchestration.kjb`) across Customer, Location, Product, and Time dimensions loading `SalesFact` in MySQL OLAP (`olap.sql`), visualized in Power BI (`VisualizationNew.pbix`).',
    highlights: [
      'Analyzed $322.97K total revenue ($15.38K gross income, 5,510 units, 6.97 avg rating) across 1,000 invoices',
      'Naypyitaw led branch revenue ($110.6K), while Food & Beverages topped product lines ($56.1K)',
      'Members drove 57.7% of units sold (3,181 units / $189.7K), outperforming Normal customers ($133.3K)',
      'Identified Q1 seasonality dip in February ($97.2K) followed by March recovery ($109.5K)',
    ],
    metrics: [
      { label: 'Total Revenue', value: '$322.97K' },
      { label: 'Member Share', value: '57.7% Units' },
      { label: 'Transactions', value: '1,000 OLAP' },
    ],
    stack: ['SQL', 'Pentaho', 'Power BI', 'Python'],
    repoLabel: 'View GitHub Profile',
    links: {
      github: 'https://github.com/MarcelFarel',
      live: null,
    },
    image: 'assets/projects/data-engineering.jpg',
    imageAlt: 'Power BI Myanmar Supermarket Sales Analysis dashboard showing $322.97K total revenue, city revenue comparison, Member vs Normal donut, product line ranking, and Q1 monthly trend',
    visualTheme: 'etl',
  },
];

/**
 * Renders the project's real screenshot (`project.image`) when available,
 * falling back cleanly to custom SVG architecture artwork until a screenshot is provided.
 */
export function renderProjectVisual(project, uid = 'v') {
  if (project?.image) {
    const alt = project.imageAlt || `${project.title} project screenshot`;
    return `<img class="proj-art proj-art--photo" src="${project.image}" alt="${alt}" loading="lazy" decoding="async" draggable="false">`;
  }
  return renderProjectArtwork(project?.visualTheme, uid);
}

/**
 * Generates clean, custom technical SVG architecture artwork for each project
 * with unique gradient IDs (`uid`) so multiple mounted views never collide.
 */
export function renderProjectArtwork(visualTheme, uid = 'v') {
  switch (visualTheme) {
    case 'pos':
      return `
        <svg class="proj-art" viewBox="0 0 480 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="posBg-${uid}" x1="0" y1="0" x2="480" y2="300" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#141923"/>
              <stop offset="100%" stop-color="#0C0E13"/>
            </linearGradient>
            <linearGradient id="posAccent-${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#7CC4FF"/>
              <stop offset="100%" stop-color="#38BDF8"/>
            </linearGradient>
          </defs>
          <rect width="480" height="300" fill="url(#posBg-${uid})"/>
          <g opacity="0.16" stroke="#7CC4FF" stroke-width="0.8">
            <path d="M0 60H480M0 120H480M0 180H480M0 240H480M80 0V300M160 0V300M240 0V300M320 0V300M400 0V300"/>
          </g>
          <rect x="44" y="42" width="234" height="216" rx="16" fill="#1A202C" stroke="rgba(244,246,250,0.14)"/>
          <rect x="62" y="60" width="90" height="10" rx="5" fill="#7CC4FF" opacity="0.9"/>
          <circle cx="250" cy="65" r="5" fill="#22C55E"/>
          <rect x="62" y="86" width="92" height="58" rx="10" fill="#12161F" stroke="rgba(124,196,255,0.35)"/>
          <text x="74" y="106" fill="#94A3B8" font-family="monospace" font-size="9">RIDE 01</text>
          <text x="74" y="129" fill="#F8FAFC" font-family="monospace" font-size="18" font-weight="700">14:28</text>
          <rect x="166" y="86" width="94" height="58" rx="10" fill="#12161F" stroke="rgba(244,246,250,0.1)"/>
          <text x="178" y="106" fill="#94A3B8" font-family="monospace" font-size="9">RIDE 02</text>
          <text x="178" y="129" fill="#7CC4FF" font-family="monospace" font-size="18" font-weight="700">08:45</text>
          <rect x="62" y="160" width="198" height="36" rx="9" fill="rgba(34,197,94,0.12)" stroke="rgba(34,197,94,0.35)"/>
          <circle cx="78" cy="178" r="4" fill="#22C55E"/>
          <text x="90" y="182" fill="#DCFCE7" font-family="monospace" font-size="10.5">LOCAL QUEUE · 3 BRANCHES</text>
          <rect x="62" y="210" width="198" height="30" rx="8" fill="url(#posAccent-${uid})"/>
          <text x="104" y="229" fill="#0B0F17" font-family="monospace" font-size="11" font-weight="700">PRINT RECEIPT ↗</text>
          <path d="M312 68C312 60 318 54 326 54H422C430 54 436 60 436 68V238L424 230L412 238L400 230L388 238L376 230L364 238L352 230L340 238L328 230L312 238V68Z" fill="#F6F7FA"/>
          <text x="330" y="82" fill="#111216" font-family="monospace" font-size="10.5" font-weight="700">DINOPLAY POS</text>
          <line x1="328" y1="94" x2="420" y2="94" stroke="#CBD5E1" stroke-dasharray="3 3"/>
          <rect x="328" y="108" width="64" height="7" rx="3.5" fill="#94A3B8"/>
          <rect x="328" y="124" width="88" height="7" rx="3.5" fill="#CBD5E1"/>
          <rect x="328" y="140" width="52" height="7" rx="3.5" fill="#CBD5E1"/>
          <line x1="328" y1="162" x2="420" y2="162" stroke="#CBD5E1" stroke-dasharray="3 3"/>
          <text x="328" y="182" fill="#111216" font-family="monospace" font-size="10" font-weight="700">ESC/POS · BT</text>
          <rect x="328" y="196" width="90" height="18" rx="3" fill="#111216" opacity="0.88"/>
        </svg>`;
    case 'tracker':
      return `
        <svg class="proj-art" viewBox="0 0 480 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="trBg-${uid}" x1="0" y1="0" x2="480" y2="300" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#121821"/>
              <stop offset="100%" stop-color="#0E1117"/>
            </linearGradient>
          </defs>
          <rect width="480" height="300" fill="url(#trBg-${uid})"/>
          <circle cx="155" cy="150" r="92" stroke="rgba(244,246,250,0.08)" stroke-width="14"/>
          <circle cx="155" cy="150" r="92" stroke="#7CC4FF" stroke-width="14" stroke-linecap="round" stroke-dasharray="410 580" transform="rotate(-90 155 150)"/>
          <circle cx="155" cy="150" r="68" stroke="rgba(34,197,94,0.2)" stroke-width="10"/>
          <circle cx="155" cy="150" r="68" stroke="#22C55E" stroke-width="10" stroke-linecap="round" stroke-dasharray="275 430" transform="rotate(-90 155 150)"/>
          <text x="155" y="146" text-anchor="middle" fill="#F8FAFC" font-family="monospace" font-size="24" font-weight="700">1,840</text>
          <text x="155" y="168" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="10">KCAL · LOCAL DB</text>
          <rect x="278" y="54" width="160" height="86" rx="14" fill="#1A202C" stroke="rgba(124,196,255,0.3)"/>
          <text x="294" y="78" fill="#7CC4FF" font-family="monospace" font-size="10">OPENROUTER VISION</text>
          <rect x="294" y="92" width="124" height="8" rx="4" fill="#F8FAFC" opacity="0.85"/>
          <rect x="294" y="108" width="88" height="7" rx="3.5" fill="#94A3B8" opacity="0.6"/>
          <rect x="278" y="158" width="160" height="86" rx="14" fill="#161B24" stroke="rgba(244,246,250,0.12)"/>
          <text x="294" y="182" fill="#22C55E" font-family="monospace" font-size="10">SQLITE + ON-DEVICE</text>
          <text x="294" y="206" fill="#E2E8F0" font-family="monospace" font-size="12">0 Cloud Photos</text>
          <text x="294" y="226" fill="#94A3B8" font-family="monospace" font-size="10">Flutter Offline Store</text>
        </svg>`;
    case 'crypto':
      return `
        <svg class="proj-art" viewBox="0 0 480 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="crBg-${uid}" x1="0" y1="0" x2="480" y2="300" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#141720"/>
              <stop offset="100%" stop-color="#0B0D12"/>
            </linearGradient>
            <linearGradient id="crLine-${uid}" x1="48" y1="210" x2="432" y2="90" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#7CC4FF" stop-opacity="0.3"/>
              <stop offset="100%" stop-color="#22C55E"/>
            </linearGradient>
          </defs>
          <rect width="480" height="300" fill="url(#crBg-${uid})"/>
          <!-- Browser Frame -->
          <rect x="38" y="34" width="404" height="232" rx="16" fill="#171B24" stroke="rgba(244,246,250,0.14)"/>
          <circle cx="58" cy="52" r="4" fill="#475569"/>
          <circle cx="72" cy="52" r="4" fill="#475569"/>
          <circle cx="86" cy="52" r="4" fill="#475569"/>
          <text x="112" y="56" fill="#7CC4FF" font-family="monospace" font-size="10.5" font-weight="700">cryPIto · MARKET</text>
          <line x1="38" y1="68" x2="442" y2="68" stroke="rgba(244,246,250,0.09)"/>
          <!-- Sparkline Trend -->
          <path d="M58 174 L108 156 L156 164 L212 128 L266 138 L324 102 L378 110 L422 86" stroke="url(#crLine-${uid})" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
          <circle cx="422" cy="86" r="4.5" fill="#22C55E"/>
          <!-- Asset Ticker Cards -->
          <rect x="56" y="192" width="114" height="56" rx="10" fill="#10131A" stroke="rgba(124,196,255,0.28)"/>
          <text x="68" y="214" fill="#F8FAFC" font-family="monospace" font-size="11.5" font-weight="700">BTC</text>
          <text x="68" y="234" fill="#22C55E" font-family="monospace" font-size="10">+4.82% ↗</text>

          <rect x="182" y="192" width="114" height="56" rx="10" fill="#10131A" stroke="rgba(244,246,250,0.1)"/>
          <text x="194" y="214" fill="#F8FAFC" font-family="monospace" font-size="11.5" font-weight="700">ETH</text>
          <text x="194" y="234" fill="#7CC4FF" font-family="monospace" font-size="10">+2.95% ↗</text>

          <rect x="308" y="192" width="114" height="56" rx="10" fill="#10131A" stroke="rgba(244,246,250,0.1)"/>
          <text x="320" y="214" fill="#F8FAFC" font-family="monospace" font-size="11.5" font-weight="700">SOL</text>
          <text x="320" y="234" fill="#22C55E" font-family="monospace" font-size="10">+6.14% ↗</text>
        </svg>`;
    case 'etl':
    default:
      return `
        <svg class="proj-art" viewBox="0 0 480 300" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <rect width="480" height="300" fill="#12141B"/>
          <g stroke="#7CC4FF" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.55">
            <line x1="240" y1="150" x2="108" y2="76"/>
            <line x1="240" y1="150" x2="372" y2="76"/>
            <line x1="240" y1="150" x2="108" y2="224"/>
            <line x1="240" y1="150" x2="372" y2="224"/>
          </g>
          <rect x="46" y="48" width="124" height="54" rx="12" fill="#1B1F2A" stroke="rgba(244,246,250,0.15)"/>
          <text x="108" y="72" text-anchor="middle" fill="#7CC4FF" font-family="monospace" font-size="9.5">DIM_CUSTOMER</text>
          <text x="108" y="89" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="9">Pentaho .ktr</text>

          <rect x="310" y="48" width="124" height="54" rx="12" fill="#1B1F2A" stroke="rgba(244,246,250,0.15)"/>
          <text x="372" y="72" text-anchor="middle" fill="#7CC4FF" font-family="monospace" font-size="9.5">DIM_PRODUCT</text>
          <text x="372" y="89" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="9">Pentaho .ktr</text>

          <rect x="46" y="198" width="124" height="54" rx="12" fill="#1B1F2A" stroke="rgba(244,246,250,0.15)"/>
          <text x="108" y="222" text-anchor="middle" fill="#7CC4FF" font-family="monospace" font-size="9.5">DIM_LOCATION</text>
          <text x="108" y="239" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="9">OLAP SQL</text>

          <rect x="310" y="198" width="124" height="54" rx="12" fill="#1B1F2A" stroke="rgba(244,246,250,0.15)"/>
          <text x="372" y="222" text-anchor="middle" fill="#7CC4FF" font-family="monospace" font-size="9.5">DIM_TIME</text>
          <text x="372" y="239" text-anchor="middle" fill="#94A3B8" font-family="monospace" font-size="9">Power BI</text>

          <rect x="172" y="116" width="136" height="68" rx="14" fill="#1E293B" stroke="#7CC4FF" stroke-width="1.8"/>
          <text x="240" y="144" text-anchor="middle" fill="#F8FAFC" font-family="monospace" font-size="12" font-weight="700">SALES_FACT</text>
          <text x="240" y="164" text-anchor="middle" fill="#7CC4FF" font-family="monospace" font-size="9.5">STAR SCHEMA OLAP</text>
        </svg>`;
  }
}
