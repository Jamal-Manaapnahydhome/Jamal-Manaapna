import type { ImageKey, Property, Purpose, SubscriptionPlan } from '../types';

export const SUPPORT_PHONE_DISPLAY = '+91 97011 88594';
export const SUPPORT_PHONE_TEL = '+919701188594';
export const SUPPORT_WHATSAPP_DIGITS = '919701188594';
export const SUPPORT_EMAIL = 'info@manaapnahydhome.in';

export function getSupportWhatsappUrl(text?: string): string {
  const base = `https://wa.me/${SUPPORT_WHATSAPP_DIGITS}`;
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export interface LandmarkSlide {
  id: 'charminar' | 'hussainSagar' | 'golconda' | 'durgamCheruvu' | 'chowmahalla';
  name: string;
  caption: string;
  locality: string;
  imageSrc: string;
  alt: string;
}

export const LANDMARK_BACKDROPS = {
  charminar: '/src/assets/images/hyd_charminar_twilight_1798068066875.jpg',
  hussainSagar: '/src/assets/images/hyd_hussain_sagar_1798068068296.jpg',
  golconda: '/src/assets/images/hyd_golconda_fort_1798068065445.jpg',
  durgamCheruvu: '/src/assets/images/hyd_durgam_cheruvu_1798068068927.jpg',
  chowmahalla: '/src/assets/images/hyd_chowmahalla_palace_1798068068394.jpg',
} as const;

export const HYDERABAD_LANDMARKS: LandmarkSlide[] = [
  {
    id: 'charminar',
    name: 'Charminar',
    caption: 'Iconic twilight arches of Old Hyderabad',
    locality: 'Begumpet',
    imageSrc: LANDMARK_BACKDROPS.charminar,
    alt: 'Charminar monument illuminated at twilight in Hyderabad',
  },
  {
    id: 'hussainSagar',
    name: 'Hussain Sagar',
    caption: 'Lakefront calm along Necklace Road',
    locality: 'Somajiguda',
    imageSrc: LANDMARK_BACKDROPS.hussainSagar,
    alt: 'Hussain Sagar Lake and Buddha statue at sunset in Hyderabad',
  },
  {
    id: 'durgamCheruvu',
    name: 'Durgam Cheruvu',
    caption: 'Cable bridge gateway to HITEC City',
    locality: 'HITEC City',
    imageSrc: LANDMARK_BACKDROPS.durgamCheruvu,
    alt: 'Durgam Cheruvu cable bridge reflected in lake water at dusk in Hyderabad',
  },
  {
    id: 'golconda',
    name: 'Golconda Fort',
    caption: 'Morning mist over Deccan granite hills',
    locality: 'Gachibowli',
    imageSrc: LANDMARK_BACKDROPS.golconda,
    alt: 'Golconda Fort stone ramparts overlooking misty hills in Hyderabad',
  },
  {
    id: 'chowmahalla',
    name: 'Chowmahalla Palace',
    caption: 'Timeless symmetry and courtyard gardens',
    locality: 'Banjara Hills',
    imageSrc: LANDMARK_BACKDROPS.chowmahalla,
    alt: 'Chowmahalla Palace courtyard domes and reflecting pool in morning light',
  },
];

export const GST_PERCENT = 18;

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'starter_1m',
    label: '1 Month Plan',
    durationLabel: 'Valid for 1 month',
    durationDays: 30,
    baseAmountInr: 199,
    gstPercent: GST_PERCENT,
    amountInr: Math.round(199 * (1 + GST_PERCENT / 100)), // ₹235 incl. 18% GST
    contactLimit: 10,
    contactsSummary: '10 owner contact numbers',
    tagline: 'Suited for a quick apartment or PG search.',
    features: [
      'Unlock up to 10 direct owner phone numbers',
      'Re-view unlocked contacts anytime without extra credit',
      'Zero brokerage on rent, buy, PG, and commercial',
      'Valid for 30 days from activation',
    ],
  },
  {
    id: 'standard_2m',
    label: '2 Month Plan',
    durationLabel: 'Valid for 2 months',
    durationDays: 60,
    baseAmountInr: 399,
    gstPercent: GST_PERCENT,
    amountInr: Math.round(399 * (1 + GST_PERCENT / 100)), // ₹471 incl. 18% GST
    contactLimit: 30,
    contactsSummary: '30 owner contact numbers',
    tagline: 'Balanced choice for families comparing neighborhoods across India.',
    recommended: true,
    features: [
      'Unlock up to 30 direct owner phone numbers',
      'Re-view unlocked contacts anytime without extra credit',
      'Priority owner call window visibility',
      'Valid for 60 days from activation',
    ],
  },
  {
    id: 'value_3m',
    label: '3 Month Plan',
    durationLabel: 'Valid for 3 months',
    durationDays: 90,
    baseAmountInr: 499,
    gstPercent: GST_PERCENT,
    amountInr: Math.round(499 * (1 + GST_PERCENT / 100)), // ₹589 incl. 18% GST
    contactLimit: 50,
    contactsSummary: '50 owner contact numbers',
    tagline: 'Ideal for villa buyers, corporate relocations, or commercial leasing.',
    features: [
      'Unlock up to 50 direct owner phone numbers',
      'Access across rent, resale, PG, and commercial listings',
      'Keep your full unlocked history in your account',
      'Valid for 90 days from activation',
    ],
  },
];

export const STARTER_CONTACT_PHONES: Record<string, { name: string; phone: string; window: string }> = {
  'hyd-gachibowli-3bhk': { name: 'Srinivas Rao', phone: '+91 98480 41209', window: '10 AM – 7 PM' },
  'hyd-jubilee-villa': { name: 'Kavitha Reddy', phone: '+91 98490 55814', window: '11 AM – 6 PM' },
  'hyd-kondapur-2bhk': { name: 'Praveen Kumar', phone: '+91 99660 22318', window: '9 AM – 8 PM' },
  'hyd-kokapet-3bhk': { name: 'Anand Kulkarni', phone: '+91 97010 64920', window: '10 AM – 7 PM' },
  'hyd-hitec-office': { name: 'Farhan Siddiqui', phone: '+91 98660 77401', window: '9:30 AM – 6:30 PM' },
  'hyd-banjara-2bhk': { name: 'Meenakshi Nair', phone: '+91 99490 31805', window: '10 AM – 8 PM' },
};

export const IMAGE_MAP: Record<ImageKey, { src: string; label: string }> = {
  hero: {
    src: '/src/assets/images/hero_hyderabad_terrace_1798061227817.jpg',
    label: 'Jubilee Terrace Living',
  },
  gachibowli: {
    src: '/src/assets/images/prop_gachibowli_apartment_1798061228541.jpg',
    label: 'High-Rise Living Room',
  },
  jubilee: {
    src: '/src/assets/images/prop_jubilee_villa_1798061229852.jpg',
    label: 'Courtyard Villa',
  },
  kondapur: {
    src: '/src/assets/images/prop_kondapur_interior_1798061226267.jpg',
    label: 'Dining & Kitchen',
  },
  kokapet: {
    src: '/src/assets/images/prop_kokapet_skyline_1798061230035.jpg',
    label: 'Skyline Balcony',
  },
  commercial: {
    src: '/src/assets/images/prop_commercial_office_1798061229840.jpg',
    label: 'Boutique Office Suite',
  },
};

export const HYDERABAD_LOCALITIES = [
  'Toli Chowki',
  'Gachibowli',
  'Jubilee Hills',
  'Banjara Hills',
  'Kondapur',
  'Kokapet',
  'HITEC City',
  'Madhapur',
  'Financial District',
  'Manikonda',
  'Mehdipatnam',
  'Shaikpet',
  'Golconda',
  'Attapur',
  'Begumpet',
  'Secunderabad',
  'Kompally',
  'Somajiguda',
  'Nallagandla',
  'Miyapur',
  'Kukatpally',
  'Narsingi',
  'Uppal',
  'LB Nagar',
  'Ameerpet',
  'Dilsukhnagar',
  'Himayatnagar',
  'Masab Tank',
  'Tarnaka',
  'Malakpet',
  'Hafeezpet',
  'Chandanagar',
  'Bachupally',
  'Nizampet',
  'Tellapur',
  'Shamshabad',
];

export const INDIA_STATES_AND_LOCALITIES: Record<string, string[]> = {
  Telangana: [
    ...HYDERABAD_LOCALITIES,
    'Warangal (Hanamkonda)',
    'Warangal (Kazipet)',
    'Nizamabad',
    'Karimnagar',
  ],
  'Andhra Pradesh': [
    'Visakhapatnam — MVP Colony',
    'Visakhapatnam — Madhurawada',
    'Visakhapatnam — Gajuwaka',
    'Visakhapatnam — Seethammadhara',
    'Vijayawada — Benz Circle',
    'Vijayawada — Moghalrajpuram',
    'Vijayawada — Patamata',
    'Tirupati — Alipiri',
    'Tirupati — Renigunta Road',
    'Guntur — Brodipet',
    'Guntur — Lakshmipuram',
    'Amaravati',
    'Nellore — Magunta Layout',
    'Rajahmundry — Danavaipeta',
  ],
  Maharashtra: [
    'Mumbai — Bandra West',
    'Mumbai — Andheri West',
    'Mumbai — Powai',
    'Mumbai — Lower Parel',
    'Mumbai — Dadar',
    'Mumbai — Borivali West',
    'Thane West',
    'Navi Mumbai — Vashi',
    'Navi Mumbai — Kharghar',
    'Pune — Hinjewadi',
    'Pune — Baner',
    'Pune — Kharadi',
    'Pune — Wakad',
    'Pune — Koregaon Park',
    'Pune — Viman Nagar',
    'Pune — Kothrud',
    'Nagpur — Dharampeth',
    'Nagpur — Ramdaspeth',
    'Nashik — Gangapur Road',
  ],
  Karnataka: [
    'Bengaluru — Indiranagar',
    'Bengaluru — Koramangala',
    'Bengaluru — Whitefield',
    'Bengaluru — HSR Layout',
    'Bengaluru — Electronic City',
    'Bengaluru — Jayanagar',
    'Bengaluru — Hebbal',
    'Bengaluru — Marathahalli',
    'Bengaluru — Bellandur',
    'Bengaluru — Sarjapur Road',
    'Mysuru — Vijayanagar',
    'Mysuru — Gokulam',
    'Mangaluru — Kadri',
    'Mangaluru — Bejai',
  ],
  'Tamil Nadu': [
    'Chennai — Adyar',
    'Chennai — Anna Nagar',
    'Chennai — Velachery',
    'Chennai — T. Nagar',
    'Chennai — OMR Sholinganallur',
    'Chennai — Porur',
    'Chennai — Mylapore',
    'Chennai — Tambaram',
    'Coimbatore — RS Puram',
    'Coimbatore — Peelamedu',
    'Coimbatore — Race Course',
    'Madurai — Anna Nagar',
    'Madurai — KK Nagar',
    'Trichy — Thillai Nagar',
  ],
  'Delhi NCR': [
    'New Delhi — South Extension',
    'New Delhi — Saket',
    'New Delhi — Dwarka',
    'New Delhi — Rohini',
    'New Delhi — Vasant Kunj',
    'New Delhi — Hauz Khas',
    'New Delhi — Lajpat Nagar',
    'Gurugram — DLF Phase 1–5',
    'Gurugram — Cyber City',
    'Gurugram — Sohna Road',
    'Gurugram — Golf Course Road',
    'Noida — Sector 62',
    'Noida — Sector 137',
    'Greater Noida West',
    'Ghaziabad — Indirapuram',
  ],
  Gujarat: [
    'Ahmedabad — SG Highway',
    'Ahmedabad — Bodakdev',
    'Ahmedabad — Satellite',
    'Ahmedabad — Prahlad Nagar',
    'Ahmedabad — Navrangpura',
    'Ahmedabad — Bopal',
    'Surat — Vesu',
    'Surat — Adajan',
    'Surat — Piplod',
    'Vadodara — Alkapuri',
    'Vadodara — Gotri',
    'Rajkot — Kalawad Road',
  ],
  'West Bengal': [
    'Kolkata — Salt Lake Sector V',
    'Kolkata — New Town',
    'Kolkata — Ballygunge',
    'Kolkata — Park Street',
    'Kolkata — Alipore',
    'Kolkata — Behala',
    'Kolkata — Dum Dum',
    'Siliguri — Sevoke Road',
    'Durgapur — City Centre',
  ],
  Rajasthan: [
    'Jaipur — Malviya Nagar',
    'Jaipur — Vaishali Nagar',
    'Jaipur — Mansarovar',
    'Jaipur — C-Scheme',
    'Jaipur — Jagatpura',
    'Udaipur — Fatehpura',
    'Udaipur — Hiran Magri',
    'Jodhpur — Sardarpura',
    'Jodhpur — Shastri Nagar',
  ],
  'Uttar Pradesh': [
    'Lucknow — Gomti Nagar',
    'Lucknow — Hazratganj',
    'Lucknow — Indira Nagar',
    'Lucknow — Aliganj',
    'Kanpur — Civil Lines',
    'Kanpur — Swaroop Nagar',
    'Varanasi — Lanka',
    'Varanasi — Sigra',
    'Agra — Tajganj',
    'Agra — Dayalbagh',
    'Prayagraj — Civil Lines',
  ],
  Kerala: [
    'Kochi — Kakkanad',
    'Kochi — Edappally',
    'Kochi — Panampilly Nagar',
    'Kochi — Marine Drive',
    'Thiruvananthapuram — Technopark',
    'Thiruvananthapuram — Kowdiar',
    'Thiruvananthapuram — Pattom',
    'Kozhikode — Nadakkavu',
    'Kozhikode — Mavoor Road',
    'Thrissur — Punkunnam',
  ],
  'Punjab & Chandigarh': [
    'Chandigarh — Sector 17',
    'Chandigarh — Sector 22',
    'Chandigarh — Sector 35',
    'Mohali — Phase 7',
    'Mohali — Aerocity',
    'Ludhiana — Model Town',
    'Ludhiana — Sarabha Nagar',
    'Amritsar — Ranjit Avenue',
    'Jalandhar — Model Town',
  ],
  'Madhya Pradesh': [
    'Indore — Vijay Nagar',
    'Indore — Palasia',
    'Indore — Bhawarkuan',
    'Indore — Super Corridor',
    'Bhopal — Arera Colony',
    'Bhopal — MP Nagar',
    'Bhopal — Kolar Road',
    'Gwalior — City Centre',
    'Jabalpur — Civil Lines',
  ],
  Odisha: [
    'Bhubaneswar — Patia',
    'Bhubaneswar — Jaydev Vihar',
    'Bhubaneswar — Saheed Nagar',
    'Bhubaneswar — Khandagiri',
    'Cuttack — CDA Sector 6',
    'Puri — VIP Road',
  ],
  Bihar: [
    'Patna — Boring Road',
    'Patna — Kankarbagh',
    'Patna — Bailey Road',
    'Patna — Danapur',
    'Gaya — Civil Lines',
  ],
  Assam: [
    'Guwahati — GS Road',
    'Guwahati — Dispur',
    'Guwahati — Beltola',
    'Guwahati — Six Mile',
    'Dibrugarh — Milan Nagar',
  ],
  Goa: [
    'Panaji — Miramar',
    'Panaji — Dona Paula',
    'Margao — Fatorda',
    'Porvorim',
    'Mapusa',
    'Calangute',
    'Vasco da Gama',
  ],
  Haryana: [
    'Faridabad — Sector 15',
    'Faridabad — Sector 79',
    'Panchkula — Sector 20',
    'Karnal — Sector 12',
    'Panipat — Model Town',
  ],
  Jharkhand: [
    'Ranchi — Lalpur',
    'Ranchi — Kanke Road',
    'Ranchi — Morabadi',
    'Jamshedpur — Bistupur',
    'Jamshedpur — Sakchi',
  ],
  Chhattisgarh: [
    'Raipur — Shankar Nagar',
    'Raipur — Telibandha',
    'Naya Raipur',
    'Bilaspur — Civil Lines',
  ],
  Uttarakhand: [
    'Dehradun — Rajpur Road',
    'Dehradun — Jakhan',
    'Dehradun — GMS Road',
    'Rishikesh — Tapovan',
    'Haldwani — Kaladhungi Road',
  ],
  'Himachal Pradesh': [
    'Shimla — Mall Road',
    'Shimla — Kasumpti',
    'Dharamshala — McLeod Ganj',
    'Solan — Mall Road',
  ],
  'Jammu & Kashmir': [
    'Srinagar — Rajbagh',
    'Srinagar — Lal Chowk',
    'Jammu — Gandhi Nagar',
    'Jammu — Trikuta Nagar',
  ],
};

export const SUB_LOCALITIES: Record<string, string[]> = {
  // Hyderabad / Telangana — detailed local colonies & roads
  'Toli Chowki': [
    'Raghava Colony',
    'Vali Colony',
    '7 Tombs Road',
    'Mehraj Colony',
    'Aziz Bagh Colony',
    'Nadeem Colony',
    'Surya Nagar Colony',
    'Paramount Hills',
    'Sabza Colony',
    'MD Lines',
    'Salarpuria Area',
    'Hakimpet',
  ],
  Gachibowli: [
    'DLF Cyber City Road',
    'Telecom Nagar',
    'Indira Nagar',
    'Gopanpally',
    'TNGOs Colony',
    'ANR Colony',
    'Journalist Colony',
    'Wipro Circle',
    'Botanical Garden Road',
  ],
  'Jubilee Hills': [
    'Road No. 36',
    'Road No. 45',
    'Road No. 10',
    'Film Nagar',
    'Madhapur Border',
    'KBR Park Enclave',
    'Peddamma Temple Road',
    'Prashasan Nagar',
  ],
  'Banjara Hills': [
    'Road No. 1',
    'Road No. 2',
    'Road No. 12',
    'Road No. 14',
    'Mithila Nagar',
    'Venkateshwara Colony',
    'KBR National Park East',
    'Nagarjuna Circle',
  ],
  Kondapur: [
    'Kothaguda',
    'Raghavendra Colony',
    'Sriram Nagar',
    'Whitefields',
    'Raja Rajeshwari Nagar',
    'Hafeezpet Cross Road',
    'Laxmi Cyber City',
  ],
  Kokapet: [
    'Neopolis',
    'Gandipet Main Road',
    'Golden Mile Road',
    'Narsingi Junction',
    'Shankarpally Road',
    'ORR Exit 1',
  ],
  'HITEC City': [
    'Mindspace',
    'Raidurg Metro',
    'Cyber Towers',
    'Kothaguda Junction',
    'Patrika Nagar',
    'Hitech Theatre Road',
  ],
  Madhapur: [
    'Ayyappa Society',
    'Kavuri Hills',
    'Chandra Naik Thanda',
    'Image Hospital Road',
    'Durgam Cheruvu Road',
    'Siddiqui Nagar',
  ],
  'Financial District': [
    'Nanakramguda',
    'WaveRock Area',
    'ISB Road',
    'Khajaguda',
    'Gowlidoddi',
  ],
  Manikonda: [
    'Puppalaguda',
    'Alkapoor Township',
    'Lanco Hills Road',
    'Ou Colony',
    'Neknampur',
    'Chitrapuri Colony',
    'Panchavati Colony',
  ],
  Mehdipatnam: [
    'Rethibowli',
    'Gudimalkapur',
    'Humayun Nagar',
    'Vijayanagar Colony',
    'Asif Nagar',
    'Santosh Nagar',
    'Sarojini Devi Eye Hospital Road',
  ],
  Shaikpet: [
    'OU Colony',
    'Qutb Shahi Tombs Road',
    'Whisper Valley',
    'Harinagar Colony',
    'Rai Durg',
  ],
  Golconda: [
    'Bada Bazar',
    'Langar Houz',
    'Qila Road',
    'Ibrahim Bagh',
    'Taramati Baradari Road',
  ],
  Attapur: [
    'Upperpally',
    'Hyderguda',
    'Pillar No. 143',
    'Rambagh Colony',
    'Suleman Nagar',
    'Radha Krishna Nagar',
  ],
  Begumpet: [
    'Prakash Nagar',
    'Whitehouse Area',
    'Shyamlal Building Area',
    'Rasoolpura',
    'Greenlands',
    'Brahmanwadi',
  ],
  Secunderabad: [
    'Sainikpuri',
    'AS Rao Nagar',
    'Marredpally East',
    'Marredpally West',
    'Trimulgherry',
    'Alwal',
    'Bowenpally',
    'Paradise Circle',
  ],
  Kompally: [
    'Suchitra Circle',
    'Pet Basheerabad',
    'Dulapally',
    'Gundlapochampally',
    'Cine Planet Road',
  ],
  Somajiguda: [
    'Yashoda Hospital Road',
    'Raj Bhavan Road',
    'Panjagutta',
    'Durga Nagar',
  ],
  Nallagandla: [
    'Tellapur Road',
    'HUDA Layout',
    'BHEL Circle',
    'Aparna Sarovar Road',
  ],
  Miyapur: [
    'Bollaram Road',
    'Allwyn Colony',
    'Mathrusree Nagar',
    'Madeenaguda',
    'Deepthisri Nagar',
  ],
  Kukatpally: [
    'KPHB Phase 1',
    'KPHB Phase 3',
    'KPHB Phase 6',
    'KPHB Phase 9',
    'Moosapet',
    'Pragathi Nagar',
    'Balaji Nagar',
    'Vivekananda Nagar',
  ],
  Narsingi: [
    'Puppalaguda',
    'Manchirevula',
    'ORR Service Road',
    'Lanco Hills',
    'Alkapur',
  ],
  Uppal: [
    'Habsiguda',
    'Nacharam',
    'Boduppal',
    'Peerzadiguda',
    'Nagole',
    'Ramanthapur',
  ],
  'LB Nagar': [
    'Vanasthalipuram',
    'Saroornagar',
    'Mansoorabad',
    'BN Reddy Nagar',
    'Karmanghat',
  ],
  Ameerpet: [
    'SR Nagar',
    'Maitrivanam',
    'Sanjeeva Reddy Nagar',
    'Balkampet',
    'Mythrivanam Road',
  ],
  Dilsukhnagar: [
    'Kothapet',
    'Chaitanyapuri',
    'Moosarambagh',
    'Gaddiannaram',
    'Kamala Nagar',
  ],
  Himayatnagar: [
    'Narayanguda',
    'Basheerbagh',
    'Liberty Circle',
    'Hyderguda',
    'Domalguda',
  ],
  'Masab Tank': [
    'Shantinagar',
    'AC Guards',
    'Chintal Basti',
    'Ahmed Nagar',
    'NMDC Colony',
  ],
  // Other major Indian metro sub-localities
  'Bengaluru — Indiranagar': ['100 Feet Road', '12th Main', 'Defence Colony', 'HAL 2nd Stage', 'CMH Road'],
  'Bengaluru — Koramangala': ['1st Block', '4th Block', '5th Block', '6th Block', '8th Block', 'Sony World Signal'],
  'Bengaluru — Whitefield': ['ITPL Main Road', 'Brookefield', 'Hope Farm', 'Varthur', 'Kadugodi'],
  'Bengaluru — HSR Layout': ['Sector 1', 'Sector 2', 'Sector 4', 'Sector 6', '27th Main Road'],
  'Mumbai — Bandra West': ['Pali Hill', 'Carter Road', 'Linking Road', 'Chapel Road', 'Turner Road'],
  'Mumbai — Andheri West': ['Lokhandwala', 'Versova', 'DN Nagar', 'Four Bungalows', 'Oshiwara'],
  'Pune — Hinjewadi': ['Phase 1', 'Phase 2', 'Phase 3', 'Blue Ridge', 'Megapolis'],
  'Pune — Baner': ['Baner Road', 'Pancard Club Road', 'Balewadi High Street', 'Sus Road'],
  'Chennai — Adyar': ['Gandhi Nagar', 'Indira Nagar', 'Shastri Nagar', 'Besant Nagar Border'],
  'Chennai — Anna Nagar': ['2nd Avenue', 'Shanthi Colony', 'Anna Nagar East', 'Anna Nagar West'],
  'New Delhi — South Extension': ['Part 1', 'Part 2', 'Kotla Mubarakpur', 'Andrews Ganj'],
  'Gurugram — DLF Phase 1–5': ['Phase 1', 'Phase 2', 'Phase 3', 'Phase 4', 'Phase 5', 'Galleria Market'],
};

export function getSubLocalities(area: string): string[] {
  if (!area) return [];
  const norm = area.trim().toLowerCase();
  const exact = SUB_LOCALITIES[area.trim()];
  if (exact) return exact;
  for (const [key, list] of Object.entries(SUB_LOCALITIES)) {
    if (key.toLowerCase() === norm) return list;
  }
  return [];
}

export function findParentAreaBySubLocality(query: string): string | null {
  const norm = query.trim().toLowerCase();
  if (!norm) return null;
  for (const [area, subs] of Object.entries(SUB_LOCALITIES)) {
    if (subs.some((s) => s.toLowerCase() === norm)) return area;
  }
  return null;
}

export const SUB_AREA_SEPARATOR = ' — ';

export function splitLocality(locality: string): { area: string; subArea: string } {
  const raw = locality.trim();
  // Match known parent areas first (handles city-area names like "Bengaluru — Indiranagar")
  for (const knownArea of Object.keys(SUB_LOCALITIES)) {
    if (raw === knownArea) return { area: knownArea, subArea: '' };
    const prefix = `${knownArea}${SUB_AREA_SEPARATOR}`;
    if (raw.startsWith(prefix)) {
      return { area: knownArea, subArea: raw.slice(prefix.length).trim() };
    }
    const commaPrefix = `${knownArea}, `;
    if (raw.toLowerCase().startsWith(commaPrefix.toLowerCase())) {
      return { area: knownArea, subArea: raw.slice(commaPrefix.length).trim() };
    }
  }
  const allKnown = Object.values(INDIA_STATES_AND_LOCALITIES).flat();
  for (const knownArea of allKnown) {
    if (raw === knownArea) return { area: knownArea, subArea: '' };
  }
  const idx = raw.indexOf(SUB_AREA_SEPARATOR);
  if (idx !== -1) {
    return {
      area: raw.slice(0, idx).trim(),
      subArea: raw.slice(idx + SUB_AREA_SEPARATOR.length).trim(),
    };
  }
  return { area: raw, subArea: '' };
}

export function formatLocalityWithSubArea(area: string, subArea: string, maxLen = 60): string {
  const cleanArea = area.trim();
  const cleanSub = subArea.trim();
  if (!cleanSub) return cleanArea.slice(0, maxLen);
  const combined = `${cleanArea}${SUB_AREA_SEPARATOR}${cleanSub}`;
  if (combined.length <= maxLen) return combined;
  return cleanArea.slice(0, maxLen);
}

export const INDIA_STATES = Object.keys(INDIA_STATES_AND_LOCALITIES);

export const ALL_INDIA_LOCALITIES = Array.from(
  new Set(Object.values(INDIA_STATES_AND_LOCALITIES).flat())
);

export function getLocalitiesForState(state: string): string[] {
  if (!state || state === 'all') return ALL_INDIA_LOCALITIES;
  return INDIA_STATES_AND_LOCALITIES[state] || ALL_INDIA_LOCALITIES;
}

export interface PopularLocalityChip {
  state: string;
  area: string;
  label: string;
}

export function getShortLocalityLabel(area: string): string {
  const parts = area.split(SUB_AREA_SEPARATOR);
  if (parts.length > 1) {
    return parts.slice(1).join(' — ').trim();
  }
  return area.trim();
}

const POPULAR_AREA_NAMES_BY_STATE: Record<string, string[]> = {
  Telangana: ['Toli Chowki', 'Gachibowli', 'Jubilee Hills', 'Kondapur'],
  'Andhra Pradesh': [
    'Visakhapatnam — MVP Colony',
    'Vijayawada — Benz Circle',
    'Tirupati — Alipiri',
    'Guntur — Brodipet',
  ],
  Maharashtra: [
    'Mumbai — Bandra West',
    'Mumbai — Andheri West',
    'Mumbai — Powai',
    'Pune — Hinjewadi',
  ],
  Karnataka: [
    'Bengaluru — Indiranagar',
    'Bengaluru — Koramangala',
    'Bengaluru — Whitefield',
    'Mysuru — Vijayanagar',
  ],
  'Tamil Nadu': [
    'Chennai — Adyar',
    'Chennai — Anna Nagar',
    'Chennai — Velachery',
    'Coimbatore — RS Puram',
  ],
  'Delhi NCR': [
    'New Delhi — Saket',
    'New Delhi — Dwarka',
    'Gurugram — Cyber City',
    'Noida — Sector 62',
  ],
  Gujarat: [
    'Ahmedabad — SG Highway',
    'Ahmedabad — Bodakdev',
    'Surat — Vesu',
    'Vadodara — Alkapuri',
  ],
  'West Bengal': [
    'Kolkata — Salt Lake Sector V',
    'Kolkata — New Town',
    'Kolkata — Ballygunge',
    'Siliguri — Sevoke Road',
  ],
  Rajasthan: [
    'Jaipur — Malviya Nagar',
    'Jaipur — Vaishali Nagar',
    'Udaipur — Fatehpura',
    'Jodhpur — Sardarpura',
  ],
  'Uttar Pradesh': [
    'Lucknow — Gomti Nagar',
    'Lucknow — Hazratganj',
    'Kanpur — Civil Lines',
    'Varanasi — Lanka',
  ],
  Kerala: [
    'Kochi — Kakkanad',
    'Kochi — Edappally',
    'Thiruvananthapuram — Technopark',
    'Kozhikode — Nadakkavu',
  ],
  'Punjab & Chandigarh': [
    'Chandigarh — Sector 17',
    'Mohali — Phase 7',
    'Ludhiana — Model Town',
    'Amritsar — Ranjit Avenue',
  ],
  'Madhya Pradesh': [
    'Indore — Vijay Nagar',
    'Indore — Palasia',
    'Bhopal — Arera Colony',
    'Gwalior — City Centre',
  ],
  Odisha: [
    'Bhubaneswar — Patia',
    'Bhubaneswar — Jaydev Vihar',
    'Cuttack — CDA Sector 6',
    'Puri — VIP Road',
  ],
  Bihar: [
    'Patna — Boring Road',
    'Patna — Kankarbagh',
    'Patna — Bailey Road',
    'Gaya — Civil Lines',
  ],
  Assam: [
    'Guwahati — GS Road',
    'Guwahati — Dispur',
    'Guwahati — Beltola',
    'Dibrugarh — Milan Nagar',
  ],
  Goa: ['Panaji — Miramar', 'Panaji — Dona Paula', 'Porvorim', 'Calangute'],
  Haryana: [
    'Faridabad — Sector 15',
    'Panchkula — Sector 20',
    'Karnal — Sector 12',
    'Panipat — Model Town',
  ],
  Jharkhand: [
    'Ranchi — Lalpur',
    'Ranchi — Kanke Road',
    'Jamshedpur — Bistupur',
    'Jamshedpur — Sakchi',
  ],
  Chhattisgarh: [
    'Raipur — Shankar Nagar',
    'Raipur — Telibandha',
    'Naya Raipur',
    'Bilaspur — Civil Lines',
  ],
  Uttarakhand: [
    'Dehradun — Rajpur Road',
    'Dehradun — Jakhan',
    'Rishikesh — Tapovan',
    'Haldwani — Kaladhungi Road',
  ],
  'Himachal Pradesh': [
    'Shimla — Mall Road',
    'Shimla — Kasumpti',
    'Dharamshala — McLeod Ganj',
    'Solan — Mall Road',
  ],
  'Jammu & Kashmir': [
    'Srinagar — Rajbagh',
    'Srinagar — Lal Chowk',
    'Jammu — Gandhi Nagar',
    'Jammu — Trikuta Nagar',
  ],
};

export function getPopularLocalitiesForState(state: string): PopularLocalityChip[] {
  if (!state || state === 'all') {
    return [
      { state: 'Telangana', area: 'Toli Chowki', label: 'Toli Chowki' },
      { state: 'Telangana', area: 'Gachibowli', label: 'Gachibowli' },
      { state: 'Maharashtra', area: 'Mumbai — Bandra West', label: 'Bandra West' },
      { state: 'Karnataka', area: 'Bengaluru — Indiranagar', label: 'Indiranagar' },
    ];
  }
  const preferred = POPULAR_AREA_NAMES_BY_STATE[state];
  const areas = preferred && preferred.length > 0
    ? preferred
    : getLocalitiesForState(state).slice(0, 4);

  return areas.map((area) => ({
    state,
    area,
    label: getShortLocalityLabel(area),
  }));
}

export function getSearchableLocationSuggestions(state: string, area?: string): string[] {
  const baseAreas = getLocalitiesForState(state);
  if (area && area !== 'all') {
    const subs = getSubLocalities(area);
    if (subs.length > 0) {
      return [...subs.map((s) => `${area}${SUB_AREA_SEPARATOR}${s}`), ...subs];
    }
  }
  const suggestions = new Set<string>(baseAreas);
  for (const loc of baseAreas) {
    for (const sub of getSubLocalities(loc)) {
      suggestions.add(`${loc}${SUB_AREA_SEPARATOR}${sub}`);
    }
  }
  return Array.from(suggestions);
}

export function findStateByLocality(locality: string): string {
  const norm = locality.trim().toLowerCase();
  if (!norm) return 'Telangana';
  const { area, subArea } = splitLocality(locality);
  const areaNorm = area.toLowerCase();
  for (const [state, areas] of Object.entries(INDIA_STATES_AND_LOCALITIES)) {
    if (
      areas.some(
        (a) =>
          a.toLowerCase() === norm ||
          a.toLowerCase() === areaNorm ||
          norm.includes(a.toLowerCase()) ||
          a.toLowerCase().includes(areaNorm)
      )
    ) {
      return state;
    }
    if (norm.includes(state.toLowerCase())) {
      return state;
    }
  }
  const parentFromSub = findParentAreaBySubLocality(subArea || locality);
  if (parentFromSub) {
    for (const [state, areas] of Object.entries(INDIA_STATES_AND_LOCALITIES)) {
      if (areas.includes(parentFromSub)) return state;
    }
  }
  return 'Telangana';
}

export const AMENITY_OPTIONS = [
  'Power Backup',
  'Lift Access',
  '24x7 Security',
  'Covered Parking',
  'Swimming Pool',
  'Fitness Center',
  'Clubhouse',
  'High-Speed Fiber',
  'Children Play Area',
  'Solar Water Heater',
  'EV Charging',
  'Rainwater Harvesting',
];

export interface CorridorInfo {
  id: string;
  locality: string;
  title: string;
  subtitle: string;
  typicalRent: string;
  imageKey: ImageKey;
  featured?: boolean;
}

export const HYDERABAD_CORRIDORS: CorridorInfo[] = [
  {
    id: 'corridor-gachibowli',
    locality: 'Gachibowli',
    title: 'Gachibowli & Financial District',
    subtitle: 'Gated communities beside Outer Ring Road, ISB, and major tech campuses.',
    typicalRent: '₹28k – ₹68k / mo',
    imageKey: 'gachibowli',
    featured: true,
  },
  {
    id: 'corridor-jubilee',
    locality: 'Jubilee Hills',
    title: 'Jubilee & Banjara Hills',
    subtitle: 'Tree-lined avenues, courtyard villas, and quiet central apartments.',
    typicalRent: '₹45k – ₹1.4L / mo',
    imageKey: 'jubilee',
  },
  {
    id: 'corridor-kondapur',
    locality: 'Kondapur',
    title: 'Kondapur',
    subtitle: 'Family-friendly residences minutes from Botanical Garden and Kothaguda.',
    typicalRent: '₹22k – ₹48k / mo',
    imageKey: 'kondapur',
  },
  {
    id: 'corridor-kokapet',
    locality: 'Kokapet',
    title: 'Kokapet & Neopolis',
    subtitle: 'New high-floor skyline apartments with wide lake and ORR views.',
    typicalRent: '₹35k – ₹75k / mo',
    imageKey: 'kokapet',
  },
  {
    id: 'corridor-hitec',
    locality: 'HITEC City',
    title: 'HITEC City & Madhapur',
    subtitle: 'Walk-to-work studios, boutique offices, and metro-connected flats.',
    typicalRent: '₹18k – ₹95k / mo',
    imageKey: 'commercial',
    featured: true,
  },
  {
    id: 'corridor-begumpet',
    locality: 'Begumpet',
    title: 'Begumpet & Secunderabad',
    subtitle: 'Established heritage neighborhoods with direct rail and metro access.',
    typicalRent: '₹19k – ₹44k / mo',
    imageKey: 'hero',
  },
];

export const STARTER_LISTINGS: Omit<Property, 'ownerId' | 'ownerLabel' | 'createdAt' | 'updatedAt' | 'createdAtMs'>[] = [
  {
    id: 'hyd-gachibowli-3bhk',
    purpose: 'rent',
    propertyType: 'apartment',
    title: 'Sunlit Corner 3 BHK Overlooking Botanical Green Belt',
    locality: 'Gachibowli',
    landmark: 'Near Financial District Junction & ORR Exit 19',
    bhk: 3,
    areaSqft: 1940,
    price: 46000,
    deposit: 92000,
    maintenance: 4500,
    furnishing: 'semi-furnished',
    facing: 'East',
    floorInfo: '11 of 22',
    parking: 'Covered Car',
    availableFrom: 'Immediate',
    description:
      'Well-ventilated east-facing corner apartment with floor-to-ceiling living room glazing, modular teak kitchen, wardrobes in all three bedrooms, and quiet cross-breeze balconies. Direct owner lease with transparent annual escalation and zero brokerage.',
    amenities: ['Power Backup', 'Lift Access', '24x7 Security', 'Covered Parking', 'Swimming Pool', 'Fitness Center'],
    imageKey: 'gachibowli',
    customImageUrl: '',
    status: 'available',
  },
  {
    id: 'hyd-jubilee-villa',
    purpose: 'buy',
    propertyType: 'villa',
    title: 'Architectural Courtyard 4 BHK Villa with Private Garden',
    locality: 'Jubilee Hills',
    landmark: 'Off Road No. 45, quiet residential enclave',
    bhk: 4,
    areaSqft: 4250,
    price: 68500000,
    deposit: 0,
    maintenance: 8500,
    furnishing: 'semi-furnished',
    facing: 'North-East',
    floorInfo: 'G + 1 Villa',
    parking: 'Covered Car',
    availableFrom: 'Ready to Move',
    description:
      'Freehold modern residence featuring white lime plaster elevations, warm teak louvered screens, landscaped frangipani courtyard, double-height dining room, and home study. Clear GHMC title documents ready for direct buyer inspection.',
    amenities: ['24x7 Security', 'Covered Parking', 'Solar Water Heater', 'Rainwater Harvesting', 'Power Backup', 'EV Charging'],
    imageKey: 'jubilee',
    customImageUrl: '',
    status: 'available',
  },
  {
    id: 'hyd-kondapur-2bhk',
    purpose: 'rent',
    propertyType: 'apartment',
    title: 'Minimalist 2 BHK with Open Quartz Kitchen & Dining Nook',
    locality: 'Kondapur',
    landmark: '5 min from Botanical Garden & Kothaguda Signal',
    bhk: 2,
    areaSqft: 1285,
    price: 31000,
    deposit: 62000,
    maintenance: 2800,
    furnishing: 'furnished',
    facing: 'North',
    floorInfo: '4 of 10',
    parking: 'Covered Car',
    availableFrom: '2027-01-05',
    description:
      'Bright move-in ready home tailored for small families or remote professionals. Includes solid wood dining table, inverter ACs in bedrooms, chimney, water purifier, and dedicated fiber drop. Owner resides nearby for quick upkeep.',
    amenities: ['Power Backup', 'Lift Access', 'Covered Parking', 'High-Speed Fiber', '24x7 Security'],
    imageKey: 'kondapur',
    customImageUrl: '',
    status: 'available',
  },
  {
    id: 'hyd-kokapet-3bhk',
    purpose: 'buy',
    propertyType: 'apartment',
    title: 'High-Floor 3 BHK Sky Residence Facing Kokapet Skyline',
    locality: 'Kokapet',
    landmark: 'Neopolis Corridor, 8 min from Wipro Circle',
    bhk: 3,
    areaSqft: 2380,
    price: 24500000,
    deposit: 0,
    maintenance: 6200,
    furnishing: 'unfurnished',
    facing: 'East',
    floorInfo: '24 of 36',
    parking: 'Covered Car',
    availableFrom: 'Ready to Move',
    description:
      'Expansive deck balcony overlooking western Hyderabad glass towers and evening horizon. Thoughtful three-bedroom plan with utility veranda, walk-in dressing closet, dual covered bays, and direct owner resale with no middlemen fees.',
    amenities: ['Swimming Pool', 'Clubhouse', 'Fitness Center', 'EV Charging', '24x7 Security', 'Lift Access'],
    imageKey: 'kokapet',
    customImageUrl: '',
    status: 'available',
  },
  {
    id: 'hyd-hitec-office',
    purpose: 'commercial',
    propertyType: 'office',
    title: 'Boutique 18-Seat Studio Office with Glass Conference Room',
    locality: 'HITEC City',
    landmark: 'Walkable from Raidurg Metro & Mindspace Circle',
    bhk: 0,
    areaSqft: 1650,
    price: 88000,
    deposit: 264000,
    maintenance: 9500,
    furnishing: 'furnished',
    facing: 'North-East',
    floorInfo: '6 of 14',
    parking: 'Open Car',
    availableFrom: 'Immediate',
    description:
      'Daylit design-forward workspace suited for product teams, architecture studios, or advisory firms. Fitted with acoustic oak slats, eight-seater glass meeting suite, pantry counter, biometric entry, and uninterrupted generator backup.',
    amenities: ['Power Backup', 'High-Speed Fiber', 'Lift Access', '24x7 Security', 'Covered Parking'],
    imageKey: 'commercial',
    customImageUrl: '',
    status: 'available',
  },
  {
    id: 'hyd-banjara-2bhk',
    purpose: 'pg',
    propertyType: 'studio',
    title: 'Quiet Terrace Suite — Private Single Occupancy Co-Living',
    locality: 'Banjara Hills',
    landmark: 'Near KBR National Park East Gate',
    bhk: 1,
    areaSqft: 540,
    price: 19500,
    deposit: 20000,
    maintenance: 0,
    furnishing: 'furnished',
    facing: 'East',
    floorInfo: '3 of 4',
    parking: 'Two-Wheeler',
    availableFrom: 'Immediate',
    description:
      'Calm independent terrace suite with attached bathroom, work desk, pantry shelf, and shared green sit-out facing KBR canopy. Wi-Fi, water, and weekly housekeeping included in monthly rent directly with the homeowner.',
    amenities: ['High-Speed Fiber', 'Power Backup', '24x7 Security', 'Rainwater Harvesting'],
    imageKey: 'hero',
    customImageUrl: '',
    status: 'available',
  },
];

export const SAMPLE_LISTING_IDS = new Set(STARTER_LISTINGS.map((item) => item.id));

export function isSampleDemoListing(propertyId: string): boolean {
  return SAMPLE_LISTING_IDS.has(propertyId);
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactPrice(amount: number, purpose: Purpose): string {
  if (purpose === 'buy') {
    if (amount >= 10000000) {
      const cr = amount / 10000000;
      return `₹${cr.toFixed(cr % 1 === 0 ? 0 : 2)} Cr`;
    }
    if (amount >= 100000) {
      const lk = amount / 100000;
      return `₹${lk.toFixed(lk % 1 === 0 ? 0 : 1)} L`;
    }
    return formatINR(amount);
  }
  return `${formatINR(amount)} / mo`;
}

export function purposeLabel(purpose: Purpose): string {
  switch (purpose) {
    case 'rent':
      return 'Rent';
    case 'buy':
      return 'Buy';
    case 'pg':
      return 'PG / Co-living';
    case 'commercial':
      return 'Commercial';
  }
}

export function furnishingLabel(furnishing: string): string {
  switch (furnishing) {
    case 'furnished':
      return 'Fully Furnished';
    case 'semi-furnished':
      return 'Semi-Furnished';
    case 'unfurnished':
      return 'Unfurnished';
    default:
      return furnishing;
  }
}

export function bhkLabel(bhk: number, propertyType: string): string {
  if (propertyType === 'office' || propertyType === 'retail') {
    return propertyType === 'office' ? 'Office Space' : 'Retail Space';
  }
  if (bhk === 0) return 'Studio';
  return `${bhk} BHK`;
}
