import type { IconName } from '../components/Icon';

export type AuthorityType =
  | 'Local Government Authority'
  | 'State Public Works Agency'
  | 'Federal Infrastructure Agency'
  | 'Water & Sanitation Utility'
  | 'Traffic & Road Safety Authority';

export type VerificationStatus = 'VERIFIED' | 'REVIEW_DUE' | 'NOT_VERIFIED';

export type InfrastructureCategoryId =
  | 'roads'
  | 'drainage'
  | 'streetlights'
  | 'water'
  | 'waste'
  | 'buildings'
  | 'traffic'
  | 'other';

export interface InfrastructureCategoryMeta {
  id: InfrastructureCategoryId;
  label: string;
  icon: IconName;
  typicalAuthorityTypes: AuthorityType[];
  summary: string;
}

export interface GovernmentAuthority {
  id: string;
  name: string;
  type: AuthorityType;
  state: string;
  lga: string;
  department: string;
  jurisdiction: string;
  categories: InfrastructureCategoryId[];
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  reportingChannels: string[];
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  isDemo: boolean;
  latitude: number;
  longitude: number;
}

export const INFRASTRUCTURE_CATEGORIES: InfrastructureCategoryMeta[] = [
  {
    id: 'roads',
    label: 'Roads & Potholes',
    icon: 'route',
    typicalAuthorityTypes: [
      'Local Government Authority',
      'State Public Works Agency',
      'Federal Infrastructure Agency',
    ],
    summary:
      'Inner community streets are often maintained by LGAs, major urban arterials by State Public Works Agencies, and trunk highways by Federal road agencies.',
  },
  {
    id: 'drainage',
    label: 'Drainage & Flooding',
    icon: 'droplets',
    typicalAuthorityTypes: [
      'Local Government Authority',
      'State Public Works Agency',
      'Water & Sanitation Utility',
    ],
    summary:
      'Roadside culverts and community drains typically fall under LGA or State Environment & Drainage directorates depending on channel size.',
  },
  {
    id: 'streetlights',
    label: 'Streetlights',
    icon: 'lampDesk',
    typicalAuthorityTypes: ['State Public Works Agency', 'Local Government Authority'],
    summary:
      'Public corridor lighting and solar streetlight poles are commonly managed by State Electricity/Public Works boards or local council works units.',
  },
  {
    id: 'water',
    label: 'Water Infrastructure',
    icon: 'water',
    typicalAuthorityTypes: ['Water & Sanitation Utility', 'State Public Works Agency'],
    summary:
      'Burst distribution mains, public standpipes, and municipal waterworks are generally handled by State Water Corporations or utility boards.',
  },
  {
    id: 'waste',
    label: 'Waste & Environmental Issues',
    icon: 'trash',
    typicalAuthorityTypes: ['Water & Sanitation Utility', 'Local Government Authority'],
    summary:
      'Refuse collection, illegal dumping clearance, and market sanitation are typically coordinated by State Waste Management Authorities and LGA environmental health desks.',
  },
  {
    id: 'buildings',
    label: 'Public Buildings',
    icon: 'building2',
    typicalAuthorityTypes: ['Local Government Authority', 'State Public Works Agency'],
    summary:
      'Community health centers, public schools, and civic halls are maintained by the owning LGA council or State Ministry of Works & Infrastructure.',
  },
  {
    id: 'traffic',
    label: 'Traffic & Road Safety',
    icon: 'trafficCone',
    typicalAuthorityTypes: ['Traffic & Road Safety Authority', 'State Public Works Agency'],
    summary:
      'Broken traffic signals, missing road signage, and corridor safety hazards are routed to State Traffic Management or Road Safety authorities.',
  },
  {
    id: 'other',
    label: 'Other Public Infrastructure',
    icon: 'landmark',
    typicalAuthorityTypes: ['Local Government Authority', 'State Public Works Agency'],
    summary:
      'Footbridges, public parks, and shared civic amenities are reviewed by Fix9ja staff to identify the appropriate municipal custodian.',
  },
];

export const AUTHORITY_DIRECTORY_RECORDS: GovernmentAuthority[] = [
  {
    id: 'auth-ikeja-lga',
    name: 'Ikeja Local Government Area — Works & Infrastructure Desk',
    type: 'Local Government Authority',
    state: 'Lagos',
    lga: 'Ikeja',
    department: 'Department of Works, Housing & Infrastructure',
    jurisdiction: 'Ikeja LGA Local Roads, Community Drains & Public Facilities',
    categories: ['roads', 'drainage', 'buildings', 'other'],
    address: 'Alausa Secretariat Area, Ikeja, Lagos State',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 6.6018,
    longitude: 3.3515,
  },
  {
    id: 'auth-lagos-works',
    name: 'Lagos State Public Works & Arterial Roads Desk',
    type: 'State Public Works Agency',
    state: 'Lagos',
    lga: 'Statewide (Lagos)',
    department: 'State Road Maintenance & Drainage Directorate',
    jurisdiction: 'State Arterial Roads, Major Bridges & Public Streetlighting',
    categories: ['roads', 'drainage', 'streetlights', 'traffic'],
    address: 'Ojodu / Ikeja Operational Corridor, Lagos State',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'REVIEW_DUE',
    verifiedAt: null,
    isDemo: true,
    latitude: 6.6194,
    longitude: 3.3578,
  },
  {
    id: 'auth-lagos-sanitation',
    name: 'Lagos Metropolitan Waste & Sanitation Authority Desk',
    type: 'Water & Sanitation Utility',
    state: 'Lagos',
    lga: 'Yaba / Mainland',
    department: 'Municipal Refuse & Environmental Sanitation Unit',
    jurisdiction: 'Market Refuse Clearance, Skip Bins & Urban Sanitation',
    categories: ['waste', 'drainage'],
    address: 'Ijora / Mainland Operational Zone, Lagos State',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 6.5095,
    longitude: 3.3711,
  },
  {
    id: 'auth-amac-fct',
    name: 'Abuja Municipal Area Council (AMAC) — Works Unit',
    type: 'Local Government Authority',
    state: 'FCT Abuja',
    lga: 'AMAC (Wuse / Garki)',
    department: 'Area Council Engineering & Community Facilities',
    jurisdiction: 'District Access Roads, Neighborhood Walkways & Public Parks',
    categories: ['roads', 'buildings', 'waste', 'other'],
    address: 'Area 10, Garki District, Abuja FCT',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 9.0359,
    longitude: 7.4914,
  },
  {
    id: 'auth-fct-water-works',
    name: 'FCT Public Infrastructure & Water Distribution Desk',
    type: 'Water & Sanitation Utility',
    state: 'FCT Abuja',
    lga: 'Abuja Central (Wuse 2 / Maitama)',
    department: 'Urban Water Mains & Drainage Maintenance',
    jurisdiction: 'Trunk Water Pipelines, Stormwater Culverts & Boulevard Lighting',
    categories: ['water', 'drainage', 'streetlights'],
    address: 'Central Business District, Abuja FCT',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'REVIEW_DUE',
    verifiedAt: null,
    isDemo: true,
    latitude: 9.0765,
    longitude: 7.4893,
  },
  {
    id: 'auth-phc-lga',
    name: 'Port Harcourt City LGA — Public Works & Drainage',
    type: 'Local Government Authority',
    state: 'Rivers',
    lga: 'Port Harcourt City',
    department: 'Municipal Engineering & Flood Control Desk',
    jurisdiction: 'Local Streets, Stormwater Channels & Community Markets',
    categories: ['roads', 'drainage', 'waste', 'buildings'],
    address: 'Old GRA / Moscow Road Corridor, Port Harcourt',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 4.7825,
    longitude: 7.0134,
  },
  {
    id: 'auth-kano-municipal',
    name: 'Kano Municipal LGA — Works & Streetlight Unit',
    type: 'Local Government Authority',
    state: 'Kano',
    lga: 'Kano Municipal',
    department: 'Works, Solar Lighting & Environmental Health',
    jurisdiction: 'Neighborhood Roads, Solar Streetlights & Drain Desilting',
    categories: ['roads', 'streetlights', 'drainage', 'waste'],
    address: 'Kofar Nassarawa Municipal Zone, Kano State',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 12.0022,
    longitude: 8.592,
  },
  {
    id: 'auth-ibadan-north',
    name: 'Ibadan North LGA — Civil Works & Sanitation Desk',
    type: 'Local Government Authority',
    state: 'Oyo',
    lga: 'Ibadan North',
    department: 'Civil Engineering & Community Sanitation',
    jurisdiction: 'Community Culverts, Local Roads & Public Facilities',
    categories: ['roads', 'drainage', 'waste', 'buildings'],
    address: 'Agodi Gate Secretariat Corridor, Ibadan, Oyo State',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 7.402,
    longitude: 3.916,
  },
  {
    id: 'auth-edo-water-roads',
    name: 'Edo State Road & Water Infrastructure Desk',
    type: 'State Public Works Agency',
    state: 'Edo',
    lga: 'Oredo (Benin City)',
    department: 'State Urban Roads & Pipeline Coordination',
    jurisdiction: 'Ring Road Arterials, Water Pipe Breaks & Traffic Signals',
    categories: ['roads', 'water', 'traffic', 'streetlights'],
    address: 'Ring Road / Central Benin City, Edo State',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'NOT_VERIFIED',
    verifiedAt: null,
    isDemo: true,
    latitude: 6.335,
    longitude: 5.6037,
  },
  {
    id: 'auth-federal-highways',
    name: 'Federal Trunk Road & Safety Maintenance Desk',
    type: 'Federal Infrastructure Agency',
    state: 'Federal / Interstate',
    lga: 'Nationwide Trunk Corridors',
    department: 'Federal Highway & Bridge Maintenance Coordination',
    jurisdiction: 'Interstate Expressways, Federal Bridges & Highway Safety',
    categories: ['roads', 'traffic', 'other'],
    address: 'Federal Highways Coordination Network (All 36 States & FCT)',
    phone: null,
    email: null,
    website: null,
    reportingChannels: ['Fix9ja Staff Triage & Escalation Workflow'],
    verificationStatus: 'REVIEW_DUE',
    verifiedAt: null,
    isDemo: true,
    latitude: 9.082,
    longitude: 8.6753,
  },
];
