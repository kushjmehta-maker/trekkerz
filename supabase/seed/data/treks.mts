// Trek pages and regional emergency numbers. Emergency numbers were checked against the state
// disaster management authorities in December 2026. The development seed flags treks as sample
// data (noindex, banner); the production catalogue (`npm run db:catalog`) publishes them.

export type RegionSlug = 'uttarakhand' | 'himachal-pradesh';

export interface SeedRegion {
  slug: RegionSlug;
  name: string;
  countryCode: string;
  emergency: { numbers: Array<{ label: string; number: string }>; note: string };
}

const emergencyNote = (authority: string, site: string) =>
  `Checked against the ${authority} (${site}) in December 2026. Phone signal is patchy beyond the road head, so agree an emergency plan with your trek leader.`;

export const regions: SeedRegion[] = [
  {
    slug: 'uttarakhand',
    name: 'Uttarakhand',
    countryCode: 'IN',
    emergency: {
      numbers: [
        { label: 'National emergency', number: '112' },
        { label: 'Ambulance', number: '108' },
        { label: 'State emergency operations centre', number: '1070' },
        { label: 'District disaster control room', number: '1077' },
      ],
      note: emergencyNote('Uttarakhand State Disaster Management Authority', 'usdma.uk.gov.in'),
    },
  },
  {
    slug: 'himachal-pradesh',
    name: 'Himachal Pradesh',
    countryCode: 'IN',
    emergency: {
      numbers: [
        { label: 'National emergency', number: '112' },
        { label: 'Ambulance', number: '108' },
        { label: 'State emergency operations centre', number: '1070' },
        { label: 'District disaster control room', number: '1077' },
      ],
      note: emergencyNote('Himachal Pradesh State Disaster Management Authority', 'hpsdma.hp.gov.in'),
    },
  },
];

export interface SeedDay {
  title: string;
  km: number;
  from: number;
  to: number;
  text: string;
}

export interface SeedTrek {
  slug: string;
  name: string;
  region: RegionSlug;
  summary: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  maxAltitudeM: number;
  distanceKm: number;
  bestMonths: number[];
  start: { name: string; lat: number; lon: number };
  permits: string;
  access: string;
  medical: string;
  network: string;
  safetyNotes?: string;
  /** Waypoints [lat, lon, elevation m] used to build a sample GPX track and the route line. */
  route?: Array<[number, number, number]>;
  winter?: boolean;
  /** False while the content is unverified: seeded for development, left out of the production catalog. */
  catalog?: boolean;
  days: SeedDay[];
}

export const treks: SeedTrek[] = [
  {
    slug: 'kedarkantha',
    name: 'Kedarkantha',
    region: 'uttarakhand',
    summary:
      'A classic winter summit trek through pine and oak forest above Sankri, ending on a 3,810 m summit with views of Swargarohini and Bandarpunch.',
    difficulty: 2,
    maxAltitudeM: 3810,
    distanceKm: 20,
    bestMonths: [12, 1, 2, 3, 4],
    start: { name: 'Sankri', lat: 31.0757, lon: 78.1883 },
    permits: 'Forest entry permit for Govind Pashu Vihar National Park, issued at Sankri. Carry photo ID.',
    access: 'Nearest railhead and airport: Dehradun. Sankri is about 200 km (8 to 10 hours) by road via Mussoorie and Purola.',
    medical: 'Primary health centre at Mori; nearest hospital with emergency care at Purola, then Dehradun.',
    network: 'Patchy Jio and BSNL at Sankri. No reliable network above Juda ka Talab.',
    winter: true,
    route: [
      [31.0757, 78.1883, 1920],
      [31.0661, 78.1832, 2350],
      [31.0610, 78.179, 2800],
      [31.0512, 78.1748, 3150],
      [31.042, 78.172, 3430],
      [31.0226, 78.1736, 3810],
      [31.0355, 78.1862, 3350],
      [31.048, 78.195, 3100],
      [31.0623, 78.1921, 2500],
      [31.0757, 78.1883, 1920],
    ],
    days: [
      { title: 'Dehradun to Sankri', km: 0, from: 640, to: 1920, text: 'Drive about 200 km via Mussoorie and Purola; 8 to 10 hours.' },
      { title: 'Sankri to Juda ka Talab', km: 4, from: 1920, to: 2800, text: 'Steady climb through pine forest to a lake campsite that freezes in winter.' },
      { title: 'Juda ka Talab to Kedarkantha Base', km: 4, from: 2800, to: 3430, text: 'Short day through oak and open meadows. Rest and acclimatise.' },
      { title: 'Summit day, descend to Hargaon', km: 7, from: 3430, to: 3100, text: 'Pre-dawn start to the 3,810 m summit, then a long descent to Hargaon.' },
      { title: 'Hargaon to Sankri', km: 6, from: 3100, to: 1920, text: 'Descend through forest back to Sankri.' },
      { title: 'Sankri to Dehradun', km: 0, from: 1920, to: 640, text: 'Drive back to Dehradun.' },
    ],
  },
  {
    slug: 'brahmatal',
    name: 'Brahmatal',
    region: 'uttarakhand',
    summary:
      'Frozen lakes, snow-laden forest and a ridge-top view of Trishul and Nanda Ghunti. A strong winter alternative to Kedarkantha.',
    difficulty: 2,
    maxAltitudeM: 3734,
    distanceKm: 24,
    bestMonths: [12, 1, 2, 3],
    start: { name: 'Lohajung', lat: 30.1092, lon: 79.6367 },
    permits: 'Forest department permit, usually arranged by the operator at Lohajung.',
    access: 'Nearest railhead: Kathgodam. Lohajung is about 250 km (10 to 11 hours) by road.',
    medical: 'Primary health centre at Dewal; nearest hospital at Tharali, then Haldwani.',
    network: 'Limited BSNL and Jio at Lohajung. No network on the trail.',
    winter: true,
    days: [
      { title: 'Kathgodam to Lohajung', km: 0, from: 554, to: 2300, text: 'Long scenic drive through Kumaon.' },
      { title: 'Lohajung to Bekaltal', km: 6, from: 2300, to: 2900, text: 'Climb through rhododendron forest to a forest lake.' },
      { title: 'Bekaltal to Brahmatal campsite', km: 5, from: 2900, to: 3250, text: 'Ridge walk with the first views of Trishul.' },
      { title: 'Brahmatal Top and back to camp', km: 6, from: 3250, to: 3250, text: 'Climb to the 3,734 m top above the frozen lake and return.' },
      { title: 'Camp to Lohajung', km: 9, from: 3250, to: 2300, text: 'Long descent back to Lohajung.' },
      { title: 'Lohajung to Kathgodam', km: 0, from: 2300, to: 554, text: 'Drive back to Kathgodam.' },
    ],
  },
  {
    slug: 'dayara-bugyal',
    name: 'Dayara Bugyal',
    region: 'uttarakhand',
    summary:
      'Wide alpine meadows above the Bhagirathi valley. One of the gentlest high-meadow treks for first-timers.',
    difficulty: 1,
    maxAltitudeM: 3640,
    distanceKm: 18,
    bestMonths: [1, 2, 3, 4, 5, 10, 11, 12],
    start: { name: 'Raithal', lat: 30.833, lon: 78.583 },
    permits: 'Forest permit from the Bhatwari range office, usually arranged by the operator.',
    access: 'Nearest railhead: Dehradun. Raithal is about 190 km (7 to 8 hours) by road via Uttarkashi.',
    medical: 'Primary health centre at Bhatwari; district hospital at Uttarkashi.',
    network: 'Jio and BSNL at Raithal. Weak or no signal on the meadows.',
    winter: true,
    days: [
      { title: 'Dehradun to Raithal', km: 0, from: 640, to: 2150, text: 'Drive via Uttarkashi along the Bhagirathi.' },
      { title: 'Raithal to Gui', km: 4.5, from: 2150, to: 2750, text: 'Gentle climb through oak and maple forest.' },
      { title: 'Gui to Dayara Bugyal', km: 4, from: 2750, to: 3400, text: 'Emerge onto the meadows; camp with views of Bandarpunch.' },
      { title: 'Dayara Top, descend to Barsu', km: 9, from: 3400, to: 2200, text: 'Walk up to about 3,640 m, then descend via Barnala lake to Barsu.' },
      { title: 'Barsu to Dehradun', km: 0, from: 2200, to: 640, text: 'Drive back to Dehradun.' },
    ],
  },
  {
    slug: 'valley-of-flowers',
    name: 'Valley of Flowers and Hemkund Sahib',
    region: 'uttarakhand',
    summary:
      "A UNESCO World Heritage valley of monsoon wildflowers, paired with the climb to Hemkund Sahib's glacial lake.",
    difficulty: 2,
    maxAltitudeM: 4300,
    distanceKm: 38,
    bestMonths: [7, 8, 9],
    start: { name: 'Govindghat', lat: 30.6167, lon: 79.5583 },
    permits:
      'Valley of Flowers National Park entry ticket at the Ghangaria forest check-post. The park is open June to October.',
    access: 'Nearest railhead: Haridwar or Rishikesh. Govindghat is about 270 km (10 to 11 hours) by road via Joshimath.',
    medical: 'Medical post at Ghangaria during the pilgrimage season; community health centre at Joshimath.',
    network: 'Jio and BSNL at Govindghat and partly at Ghangaria. No network inside the valley.',
    safetyNotes: 'Monsoon trek: landslides can close the road to Govindghat. Keep a buffer day.',
    route: [
      [30.6167, 79.5583, 1830],
      [30.6417, 79.5717, 2000],
      [30.6556, 79.5761, 2150],
      [30.67, 79.58, 2300],
      [30.6822, 79.5822, 2700],
      [30.6936, 79.5839, 3050],
      [30.7064, 79.5917, 3250],
      [30.7172, 79.5983, 3450],
      [30.728, 79.605, 3658],
    ],
    days: [
      { title: 'Haridwar to Govindghat', km: 0, from: 300, to: 1830, text: 'Long drive along the Alaknanda via Joshimath.' },
      { title: 'Govindghat to Ghangaria', km: 10, from: 1830, to: 3050, text: 'Steady climb along the Lakshman Ganga on a paved pilgrim trail.' },
      { title: 'Valley of Flowers and back', km: 9, from: 3050, to: 3050, text: 'Explore the valley up to about 3,658 m and return to Ghangaria.' },
      { title: 'Hemkund Sahib and back', km: 12, from: 3050, to: 3050, text: 'Steep climb to the lake at about 4,300 m. Go slowly and descend if unwell.' },
      { title: 'Ghangaria to Govindghat', km: 10, from: 3050, to: 1830, text: 'Descend and drive to Joshimath.' },
      { title: 'Joshimath to Haridwar', km: 0, from: 1830, to: 300, text: 'Drive back to Haridwar.' },
    ],
  },
  {
    slug: 'har-ki-dun',
    name: 'Har Ki Dun',
    region: 'uttarakhand',
    summary:
      "A valley trek along the Supin river past centuries-old villages to the 'Valley of Gods' beneath Swargarohini.",
    difficulty: 2,
    maxAltitudeM: 3566,
    distanceKm: 47,
    bestMonths: [4, 5, 6, 9, 10, 11],
    start: { name: 'Taluka', lat: 31.0544, lon: 78.2297 },
    permits: 'Forest entry permit for Govind Pashu Vihar National Park, issued at Sankri.',
    access: 'Nearest railhead: Dehradun. Sankri is about 200 km by road; Taluka is a further 12 km by jeep.',
    medical: 'Primary health centre at Mori; nearest hospital with emergency care at Purola.',
    network: 'Patchy at Sankri and Taluka. No network beyond Taluka.',
    days: [
      { title: 'Dehradun to Sankri', km: 0, from: 640, to: 1920, text: 'Drive via Mussoorie and Purola.' },
      { title: 'Taluka to Pauni Garaat', km: 11, from: 1920, to: 2500, text: 'Jeep to Taluka, then walk along the Supin river.' },
      { title: 'Pauni Garaat to Kalkattiyadhaar', km: 6, from: 2500, to: 2960, text: 'Pass Osla village and terraced fields.' },
      { title: 'Kalkattiyadhaar to Har Ki Dun', km: 6, from: 2960, to: 3566, text: 'Enter the valley beneath Swargarohini and Hata peak.' },
      { title: 'Har Ki Dun to Pauni Garaat', km: 13, from: 3566, to: 2500, text: 'Long descent back down the valley.' },
      { title: 'Pauni Garaat to Sankri', km: 11, from: 2500, to: 1920, text: 'Walk to Taluka and drive to Sankri.' },
      { title: 'Sankri to Dehradun', km: 0, from: 1920, to: 640, text: 'Drive back to Dehradun.' },
    ],
  },
  {
    slug: 'rupin-pass',
    name: 'Rupin Pass',
    region: 'uttarakhand',
    summary:
      'A dramatic crossing from Uttarakhand into Himachal: hanging villages, a three-tiered waterfall and a steep snow gully to the 4,650 m pass.',
    difficulty: 4,
    maxAltitudeM: 4650,
    distanceKm: 52,
    bestMonths: [5, 6, 9, 10],
    start: { name: 'Dhaula', lat: 31.115, lon: 77.9675 },
    permits: 'Forest permits for both the Uttarakhand and Himachal sections, usually arranged by the operator.',
    access: 'Nearest railhead: Dehradun. Dhaula is about 210 km (9 to 10 hours) by road. Exit is via Sangla and Shimla.',
    medical: 'Primary health centre at Mori on the Uttarakhand side; civil hospital at Sangla on the Himachal side.',
    network: 'Weak signal at Dhaula and Jiskun. None from Udaknal until Sangla.',
    safetyNotes:
      'The final gully to the pass is steep snow. Microspikes, an early start and a firm turnaround time are essential.',
    days: [
      { title: 'Dehradun to Dhaula', km: 0, from: 640, to: 1550, text: 'Drive via Mori to the road head.' },
      { title: 'Dhaula to Sewa', km: 11, from: 1550, to: 1900, text: 'Walk along the Rupin river to Sewa village.' },
      { title: 'Sewa to Jiskun', km: 10, from: 1900, to: 2300, text: 'Cross into Himachal and climb to the hanging village of Jiskun.' },
      { title: 'Jiskun to Udaknal', km: 7, from: 2300, to: 3050, text: 'Forest trail past Jhaka to a riverside camp.' },
      { title: 'Udaknal to Lower Waterfall camp', km: 7, from: 3050, to: 3500, text: 'Open meadows with the waterfall in view.' },
      { title: 'Lower to Upper Waterfall camp', km: 3, from: 3500, to: 4100, text: 'Short, steep climb beside the waterfall. Acclimatise.' },
      { title: 'Cross Rupin Pass to Ronti Gad', km: 10, from: 4100, to: 4000, text: 'Pre-dawn start up the snow gully to 4,650 m, then descend.' },
      { title: 'Ronti Gad to Sangla', km: 9, from: 4000, to: 2700, text: 'Descend to Sangla and drive towards Shimla.' },
    ],
  },
  {
    slug: 'hampta-pass',
    name: 'Hampta Pass',
    region: 'himachal-pradesh',
    summary:
      "A crossover from Kullu's green valleys into the stark desert of Lahaul, with an optional drive to Chandratal lake.",
    difficulty: 3,
    maxAltitudeM: 4270,
    distanceKm: 26,
    bestMonths: [6, 7, 8, 9, 10],
    start: { name: 'Jobra', lat: 32.283, lon: 77.215 },
    permits: 'Forest permit and green tax collected near Prini. Lahaul entry check at Chatru.',
    access: 'Nearest airport: Bhuntar (Kullu). Manali is about 50 km from Bhuntar; Jobra is a 1-hour drive from Manali.',
    medical: 'Civil hospital at Manali. No medical facility between Jobra and Chatru.',
    network: 'Signal fades after Jobra. None until the Manali side on return.',
    safetyNotes: 'Stream crossings near Shea Goru rise through the day. Cross early in the morning.',
    route: [
      [32.283, 77.215, 2990],
      [32.286, 77.245, 3100],
      [32.289, 77.28, 3400],
      [32.278, 77.31, 3600],
      [32.271, 77.335, 3950],
      [32.265, 77.355, 4270],
      [32.278, 77.372, 4000],
      [32.29, 77.39, 3800],
      [32.31, 77.405, 3550],
      [32.33, 77.42, 3300],
    ],
    days: [
      { title: 'Manali to Jobra, walk to Chika', km: 3, from: 2050, to: 3100, text: 'Drive up the Hamta road, then a short walk through maple forest.' },
      { title: 'Chika to Balu ka Ghera', km: 9, from: 3100, to: 3600, text: 'Follow the river through Juara meadows.' },
      { title: 'Cross Hampta Pass to Shea Goru', km: 10, from: 3600, to: 3800, text: 'Climb to 4,270 m, then a steep descent into Lahaul.' },
      { title: 'Shea Goru to Chatru', km: 7, from: 3800, to: 3300, text: 'Walk down the valley to the Chandra river.' },
      { title: 'Chatru to Manali', km: 0, from: 3300, to: 2050, text: 'Drive back via the Atal Tunnel; optional detour to Chandratal.' },
    ],
  },
  {
    slug: 'bhrigu-lake',
    name: 'Bhrigu Lake',
    region: 'himachal-pradesh',
    summary: 'A short, steep climb from Gulaba through alpine meadows to a high glacial lake above Manali.',
    difficulty: 2,
    maxAltitudeM: 4235,
    distanceKm: 20,
    bestMonths: [5, 6, 9, 10],
    start: { name: 'Gulaba', lat: 32.324, lon: 77.212 },
    permits: 'Forest permit from the Manali forest office, usually arranged by the operator.',
    access: 'Nearest airport: Bhuntar (Kullu). Gulaba is about 20 km from Manali.',
    medical: 'Civil hospital at Manali.',
    network: 'Signal at Gulaba. Patchy at Rola Kholi.',
    safetyNotes: 'Altitude gain is fast for a short trek. Do not skip the night at Rola Kholi.',
    days: [
      { title: 'Gulaba to Jonker Thach', km: 4, from: 2900, to: 3340, text: 'Climb through forest to a meadow campsite.' },
      { title: 'Jonker Thach to Rola Kholi', km: 5, from: 3340, to: 3900, text: 'Open slopes with views of the Pir Panjal.' },
      { title: 'Bhrigu Lake and back', km: 7, from: 3900, to: 3900, text: 'Climb to the lake at about 4,235 m and return to camp.' },
      { title: 'Rola Kholi to Vashisht', km: 9, from: 3900, to: 2050, text: 'Long descent to Vashisht hot springs.' },
    ],
  },
  {
    slug: 'beas-kund',
    name: 'Beas Kund',
    region: 'himachal-pradesh',
    summary:
      'The source of the Beas river beneath Hanuman Tibba and Friendship Peak. A short, scenic first Himalayan trek.',
    difficulty: 2,
    maxAltitudeM: 3700,
    distanceKm: 16,
    bestMonths: [5, 6, 9, 10],
    start: { name: 'Solang', lat: 32.3167, lon: 77.1561 },
    permits: 'Forest permit at Solang, usually arranged by the operator.',
    access: 'Solang is about 14 km from Manali.',
    medical: 'Civil hospital at Manali.',
    network: 'Good signal at Solang. Patchy at Dhundi; none at Bakarthach.',
    days: [
      { title: 'Solang to Dhundi', km: 6, from: 2480, to: 2850, text: 'Walk up the Solang valley along the Beas.' },
      { title: 'Dhundi to Bakarthach', km: 4, from: 2850, to: 3300, text: 'Moraine and meadows to the base camp.' },
      { title: 'Beas Kund and back', km: 8, from: 3300, to: 3300, text: 'Boulder walk to the glacial lake at about 3,700 m.' },
      { title: 'Bakarthach to Solang', km: 10, from: 3300, to: 2480, text: 'Descend the valley to Solang.' },
    ],
  },
  {
    slug: 'kareri-lake',
    name: 'Kareri Lake',
    region: 'himachal-pradesh',
    summary:
      'A forested walk along the Nyund stream to a shallow, snow-fed lake in the Dhauladhar. Good for a long weekend.',
    difficulty: 1,
    maxAltitudeM: 2934,
    distanceKm: 26,
    bestMonths: [3, 4, 5, 6, 9, 10, 11],
    start: { name: 'Ghera', lat: 32.265, lon: 76.28 },
    permits: 'No permit for Indian nationals at the time of writing. Register at Ghera.',
    access: 'Ghera is about 22 km from Dharamshala by road.',
    medical: 'Zonal hospital at Dharamshala.',
    network: 'Signal at Ghera. None near the lake.',
    days: [
      { title: 'Ghera to Reoti', km: 7, from: 1800, to: 2400, text: 'Follow the Nyund stream through forest.' },
      { title: 'Reoti to Kareri Lake', km: 5, from: 2400, to: 2934, text: 'Climb to the lake and the small temple on its shore.' },
      { title: 'Kareri Lake to Ghera', km: 12, from: 2934, to: 1800, text: 'Descend the same trail.' },
    ],
  },
  {
    slug: 'indrahar-pass',
    name: 'Indrahar Pass',
    region: 'himachal-pradesh',
    summary:
      'From McLeod Ganj over Triund to a rocky Dhauladhar pass with views into Chamba and the Pir Panjal.',
    difficulty: 3,
    maxAltitudeM: 4342,
    distanceKm: 35,
    bestMonths: [5, 6, 9, 10],
    start: { name: 'McLeod Ganj', lat: 32.2426, lon: 76.3213 },
    permits: 'Forest permit for camping beyond Triund, from the Dharamshala forest office.',
    access: 'Nearest airport: Gaggal (Kangra), about 20 km from McLeod Ganj.',
    medical: 'Zonal hospital at Dharamshala.',
    network: 'Signal up to Triund. None beyond Lahesh Cave.',
    safetyNotes: 'The final section is boulder scrambling. Avoid in rain or poor visibility.',
    days: [
      { title: 'McLeod Ganj to Triund', km: 9, from: 2082, to: 2875, text: 'Popular trail to the Triund ridge.' },
      { title: 'Triund to Lahesh Cave', km: 6, from: 2875, to: 3500, text: 'Past the Snowline cafe to a rock-shelter camp.' },
      { title: 'Indrahar Pass and back', km: 6, from: 3500, to: 3500, text: 'Scramble to the 4,342 m pass and return to Lahesh.' },
      { title: 'Lahesh Cave to McLeod Ganj', km: 15, from: 3500, to: 2082, text: 'Long descent via Triund.' },
    ],
  },
  {
    slug: 'pin-parvati-pass',
    name: 'Pin Parvati Pass',
    region: 'himachal-pradesh',
    summary:
      'A long, remote crossing from the lush Parvati valley to the cold desert of Spiti over a 5,319 m glaciated pass. For experienced trekkers only.',
    difficulty: 5,
    maxAltitudeM: 5319,
    distanceKm: 110,
    bestMonths: [7, 8, 9],
    start: { name: 'Barshaini', lat: 32.0322, lon: 77.4528 },
    permits: 'Pin Valley National Park permit and forest permits. Carry several photo ID copies.',
    access: 'Nearest airport: Bhuntar (Kullu). Barshaini is about 50 km by road. Exit is via Mudh and Kaza.',
    medical: 'Community health centre at Kasol on the Parvati side; hospital at Kaza on the Spiti side.',
    network: 'None after Kheerganga until Mudh.',
    safetyNotes:
      'Glacier travel with hidden crevasses. Roped travel, an experienced leader and prior high-altitude experience are required.',
    days: [
      { title: 'Barshaini to Kheerganga', km: 12, from: 2200, to: 2950, text: 'Popular trail to the hot springs.' },
      { title: 'Kheerganga to Tunda Bhuj', km: 10, from: 2950, to: 3285, text: 'Leave the crowds behind along the Parvati river.' },
      { title: 'Tunda Bhuj to Thakur Kuan', km: 9, from: 3285, to: 3560, text: 'Rocky trail with waterfall crossings.' },
      { title: 'Thakur Kuan to Odi Thach', km: 8, from: 3560, to: 3800, text: 'Cross Pandu Pul to wide meadows.' },
      { title: 'Odi Thach to Mantalai Lake', km: 9, from: 3800, to: 4100, text: 'Reach the source lake of the Parvati.' },
      { title: 'Acclimatisation day at Mantalai', km: 0, from: 4100, to: 4100, text: 'Rest, short acclimatisation walk, check equipment.' },
      { title: 'Mantalai to Pass base camp', km: 10, from: 4100, to: 4800, text: 'Steep moraine climb to the glacier edge.' },
      { title: 'Cross Pin Parvati Pass', km: 12, from: 4800, to: 4500, text: 'Roped glacier crossing to 5,319 m, then descend to the Pin side.' },
      { title: 'Pin side camp to Tiya', km: 12, from: 4500, to: 4000, text: 'Descend into the Pin valley.' },
      { title: 'Tiya to Mudh', km: 14, from: 4000, to: 3800, text: 'Walk through Spiti landscape to Mudh village.' },
      { title: 'Mudh to Kaza', km: 0, from: 3800, to: 3800, text: 'Drive to Kaza.' },
    ],
  },
  {
    // Drafted in June 2026 from public sources and the owner's own crossing (camp and pass
    // positions from drone and phone GPS). Verify distances, altitudes and permits before publishing.
    slug: 'buran-ghati',
    name: 'Buran Ghati',
    catalog: false,
    region: 'himachal-pradesh',
    summary:
      'From the apple villages of the Pabbar valley over the wide Dayara meadows to a 4,572 m snow pass, then a roped slide down a snow wall into Kinnaur.',
    difficulty: 4,
    maxAltitudeM: 4572,
    distanceKm: 40,
    bestMonths: [5, 6, 9, 10],
    start: { name: 'Janglik', lat: 31.3172, lon: 78.0096 },
    permits: 'Forest permits for camping, usually arranged by the operator. No inner-line permit is needed for the Barua exit.',
    access:
      'Nearest railhead: Shimla (narrow gauge from Kalka). Airports at Shimla (Jubbarhatti) and Chandigarh. Janglik is about 155 km from Shimla, 8 to 10 hours by road via Rohru and Chirgaon. Exit is at Barua, near Sangla.',
    medical: 'Community health centre at Chirgaon; civil hospital at Rohru. On the Kinnaur side, the nearest hospital is at Sangla.',
    network: 'Patchy beyond Chirgaon; a weak BSNL signal is sometimes possible at Janglik. None from Dayara until Barua.',
    safetyNotes:
      'Below the pass is a steep snow wall that is usually descended on a fixed rope; go with a team that carries rope and harnesses. Start for the pass before dawn, when the snow is firm, and keep a turnaround time. Loose rock below Litham and stream crossings rise through the day.',
    route: [
      [31.3172, 78.0096, 2865],
      [31.338, 78.062, 3386],
      [31.3637, 78.1024, 3600],
      [31.377, 78.1386, 4100],
      [31.3876, 78.1457, 4572],
      [31.3985, 78.1489, 4269],
      [31.418, 78.158, 3275],
      [31.4682, 78.1785, 2355],
    ],
    days: [
      { title: 'Shimla to Janglik', km: 0, from: 2200, to: 2865, text: 'Long drive via Rohru and Chirgaon to the last village on the road.' },
      { title: 'Janglik to Dayara', km: 7.5, from: 2865, to: 3386, text: 'Through fir and oak forest onto the Dayara meadows, the widest grass of the trek.' },
      { title: 'Dayara to Litham', km: 6, from: 3386, to: 3600, text: 'Rolling walk into the Litham cirque, where meltwater streams braid under snow walls.' },
      { title: 'Chandranahan lakes and back', km: 7, from: 3600, to: 3600, text: 'Day climb over moraine and old snow to the glacial tarns that feed the Pabbar, about 4,000 m.' },
      { title: 'Litham to Dhunda', km: 4.5, from: 3600, to: 4100, text: 'Short, steep climb to the high camp below the pass. Rest and drink water.' },
      { title: 'Cross Buran Ghati to Munirang', km: 8.5, from: 4100, to: 3275, text: 'Pre-dawn start up snow to the 4,572 m pass, a roped descent of the snow wall, then down through birch forest.' },
      { title: 'Munirang to Barua, drive to Shimla', km: 7, from: 3275, to: 2355, text: 'Descend past apple orchards to Barua and drive back via Sangla.' },
    ],
  },
];
