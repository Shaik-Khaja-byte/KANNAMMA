// ═══════════════════════════════════════════
// KANNAMMA ASHA COMMAND CENTER - DATABASE
// ═══════════════════════════════════════════

export type Language = 'en' | 'hi' | 'kn' | 'ta' | 'te';

export type RiskLevel = 'green' | 'yellow' | 'red';

export interface VitalReading {
  time: string;
  value: number;
}

export interface BPReading {
  time: string;
  systolic: number;
  diastolic: number;
}

export interface ANCVisit {
  visitNum: number;
  date: string;
  status: 'completed' | 'upcoming';
  facility: string;
  notes?: string;
  weight?: number;
  bp?: string;
}

export interface Mother {
  id: string;
  name: string;
  age: number;
  week: number;
  husbandName: string;
  phone: string;
  altPhone: string;
  address: string;
  village: string;
  subCenter?: string;
  hamlet?: string;
  district: string;
  latitude?: number | null;
  longitude?: number | null;
  aadhaar?: string;
  gravida?: number;
  parity?: number;
  lmp?: string;
  edd?: string;
  existingConditions?: string;
  bloodGroup: string;
  hbLevel: number; // Hemoglobin
  weight?: number;
  glucoseLevel?: number;
  riskLevel: RiskLevel;
  riskScore: number; // percentage
  missedCheckins: number;
  missedMedsCount: number;
  ifaTabletsGiven?: number;
  ttDoses?: number;
  ancVisitsCompleted?: number;
  lastSync: string;
  nextANC: string;
  aiRiskExplanation: string;
  doctorNotes?: string;
  emergencyContact: string;
  nearestHospital: string;
  assignedDoctor: string;
  transportAvailable: boolean;
  bp?: string;
  prescriptions: string[];
  dangerSigns?: string[];
  symptomNotes?: string;
  previousComplications?: string;
  ifaAdherence?: 'Taking regularly' | 'Irregular' | 'Not started';
  labsPending?: boolean;
  updatedAt?: string;
}

export interface AshaProfile {
  name: string;
  id: string;
  region: string;
  sector: string;
  mothersCount: number;
  online: boolean;
  avatarText: string;
}

export interface VillageCluster {
  id: string;
  name: string;
  totalMothers: number;
  highRiskMothers: number;
  emergencies: number;
  x: number; // coord for SVG mapping
  y: number;
  phcName: string;
}

export interface DailyTask {
  id: string;
  motherId: string;
  motherName: string;
  type: 'visit' | 'vitals' | 'meds' | 'ring-sync' | 'lab';
  title: string;
  description: string;
  completed: boolean;
  priority: 'high' | 'medium' | 'low';
}

export interface EmergencyLog {
  id: string;
  motherId: string;
  motherName: string;
  village: string;
  trigger: string;
  timestamp: string;
  status: 'dispatched' | 'contacted' | 'resolved';
  ambulanceETA?: string;
  doctorName: string;
}

// ── TRANSLATIONS FOR 5 REGIONAL LANGUAGES ──

export const translations: Record<Language, Record<string, string>> = {
  en: {
    dashboard: 'ASHA Dashboard',
    mothers: 'Mothers',
    highRisk: 'High Risk',
    visits: 'Home Visits',
    insights: 'AI Risk Analytics',
    emergency: 'Emergency Center',
    appointments: 'Appointments',
    records: 'Health Records',
    analytics: 'Visual Analytics',
    messages: 'Reminders & Audio',
    settings: 'System Settings',
    addMother: 'Add Mother',
    appointDoctor: 'Appoint a Doctor',
    online: 'Online',
    offline: 'Offline Mode',
    syncing: 'Syncing...',
    synced: 'Database Synced',
    saveDraft: 'Save Draft',
    saveOffline: 'Save Offline',
    submit: 'Register Mother',
    back: 'Back',
    next: 'Next',
    priorityQueue: 'Priority Queue',
    immediateAttention: 'Needs Immediate Attention',
    reviewToday: 'Review Today',
    stable: 'Stable Vitals',
    taskEngine: 'Daily Tasks',
    dailyTasks: 'Daily Tasks',
    geoCluster: 'Village Clusters',
    villageClusters: 'Mothers Map & Clusters',
    voiceAssistant: 'Voice Onboarding',
    listening: 'Listening to speech...',
    processingVoice: 'Analyzing audio (NLP)...',
    confidence: 'Confidence Score',
    totalMothers: 'Total Mothers',
    missedANC: 'Missed ANC Visits',
    emergencies: 'Emergency Alerts',
    followups: 'Pending Followups',
    pendingFollowups: 'Pending Followups',
    todayVisits: 'Today Visits',
    secPersonal: '1. Personal Details',
    secPregnancy: '2. Pregnancy Details',
    secMedical: '3. Medical Information',
    secEmergency: '4. Emergency Details',
    speakInput: 'Click microphone to dictate in regional language',
  },
  hi: {
    dashboard: 'आशा डैशबोर्ड',
    mothers: 'गर्भवती माताएं',
    highRisk: 'उच्च जोखिम',
    visits: 'गृह दौरा',
    insights: 'एआई जोखिम विश्लेषण',
    emergency: 'आपातकालीन केंद्र',
    appointments: 'अपॉइंटमेंट',
    records: 'स्वास्थ्य रिकॉर्ड',
    analytics: 'दृश्य विश्लेषण',
    messages: 'अनुस्मारक और ऑडियो',
    settings: 'सिस्टम सेटिंग्स',
    addMother: 'नई पंजीकरण',
    online: 'ऑनलाइन',
    offline: 'ऑफ़लाइन मोड',
    syncing: 'सिंक हो रहा है...',
    synced: 'डेटाबेस सिंक हो गया',
    saveDraft: 'ड्राफ्ट सहेजें',
    saveOffline: 'ऑफ़लाइन सहेजें',
    submit: 'माता का पंजीकरण करें',
    back: 'पीछे',
    next: 'आगे',
    priorityQueue: 'प्राथमिकता कतार',
    immediateAttention: 'तुरंत ध्यान देने की आवश्यकता',
    reviewToday: 'आज समीक्षा करें',
    stable: 'स्थिर स्थिति',
    taskEngine: 'दैनिक कार्य',
    geoCluster: 'ग्राम क्लस्टर',
    voiceAssistant: 'आवाज इनपुट सहायक',
    listening: 'आवाज सुन रहे हैं...',
    processingVoice: 'भाषण का विश्लेषण (NLP)...',
    confidence: 'आत्मविश्वास स्कोर',
    totalMothers: 'कुल माताएं',
    missedANC: 'छूटे हुए एएनसी',
    emergencies: 'आपातकालीन अलर्ट',
    followups: 'लंबित अनुवर्ती',
    todayVisits: 'आज के दौरे',
    secPersonal: '1. व्यक्तिगत विवरण',
    secPregnancy: '2. गर्भावस्था विवरण',
    secMedical: '3. चिकित्सा जानकारी',
    secEmergency: '4. आपातकालीन विवरण',
    speakInput: 'अपनी भाषा में बोलने के लिए माइक पर क्लिक करें',
  },
  kn: {
    dashboard: 'ಆಶಾ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    mothers: 'ಗರ್ಭಿಣಿಯರು',
    highRisk: 'ಹೆಚ್ಚು ಅಪಾಯ',
    visits: 'ಮನೆ ಭೇಟಿ',
    insights: 'ಎಐ ಅಪಾಯ ವಿಶ್ಲೇಷಣೆ',
    emergency: 'ತುರ್ತು ಕೇಂದ್ರ',
    appointments: 'ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್',
    records: 'ಆರೋಗ್ಯ ದಾಖಲೆಗಳು',
    analytics: 'ವಿಷುಯಲ್ ಅನಾಲಿಟಿಕ್ಸ್',
    messages: 'ಜ್ಞಾಪನೆಗಳು ಮತ್ತು ಆಡಿಯೋ',
    settings: 'ಸಿಸ್ಟಮ್ ಸೆಟ್ಟಿಂಗ್ಸ್',
    addMother: 'ಹೊಸ ನೋಂದಣಿ',
    online: 'ಆನ್‌ಲೈನ್',
    offline: 'ಆಫ್‌ಲೈನ್ ಮೋಡ್',
    syncing: 'ಸಿಂಕ್ ಆಗುತ್ತಿದೆ...',
    synced: 'ಡೇಟಾಬೇಸ್ ಸಿಂಕ್ ಆಗಿದೆ',
    saveDraft: 'ಕರಡು ಉಳಿಸಿ',
    saveOffline: 'ಆಫ್‌ಲೈನ್ ಉಳಿಸಿ',
    submit: 'ನೋಂದಣಿ ಮಾಡಿ',
    back: 'ಹಿಂದೆ',
    next: 'ಮುಂದೆ',
    priorityQueue: 'ಆದ್ಯತಾ ಪಟ್ಟಿ',
    immediateAttention: 'ತಕ್ಷಣದ ಗಮನ ಬೇಕು',
    reviewToday: 'ಇಂದು ಪರಿಶೀಲಿಸಿ',
    stable: 'ಸ್ಥಿರ ಸ್ಥಿತಿ',
    taskEngine: 'ದೈನಂದಿನ ಕೆಲಸಗಳು',
    geoCluster: 'ಗ್ರಾಮ ನಕ್ಷೆ',
    voiceAssistant: 'ಧ್ವನಿ ಸಹಾಯಕಿ',
    listening: 'ಮಾತು ಆಲಿಸಲಾಗುತ್ತಿದೆ...',
    processingVoice: 'ಧ್ವನಿ ವಿಶ್ಲೇಷಣೆ (NLP)...',
    confidence: 'ವಿಶ್ವಾಸಾರ್ಹತೆ ಸ್ಕೋರ್',
    totalMothers: 'ಒಟ್ಟು ತಾಯಂದಿರು',
    missedANC: 'ತಪ್ಪಿದ ಎಎನ್‌ಸಿ',
    emergencies: 'ತುರ್ತು ಎಚ್ಚರಿಕೆ',
    followups: 'ಬಾಕಿ ಇರುವ ಕೆಲಸ',
    todayVisits: 'ಇಂದಿನ ಭೇಟಿಗಳು',
    secPersonal: '1. ವೈಯಕ್ತಿಕ ವಿವರಗಳು',
    secPregnancy: '2. ಗರ್ಭಧಾರಣೆ ವಿವರಗಳು',
    secMedical: '3. ವೈದ್ಯಕೀಯ ಮಾಹಿತಿ',
    secEmergency: '4. ತುರ್ತು ವಿವರಗಳು',
    speakInput: 'ಪ್ರಾದೇಶಿಕ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಮೈಕ್ ಕ್ಲಿಕ್ ಮಾಡಿ',
  },
  ta: {
    dashboard: 'ஆஷா டாஷ்போர்டு',
    mothers: 'கர்ப்பிணி தாய்மார்கள்',
    highRisk: 'அதிக ஆபத்து',
    visits: 'வீட்டு வருகை',
    insights: 'AI ஆபத்து பகுப்பாய்வு',
    emergency: 'அவசர சிகிச்சை மையம்',
    appointments: 'சந்திப்புகள்',
    records: 'ஆரோக்கிய பதிவுகள்',
    analytics: 'வரைபட பகுப்பாய்வு',
    messages: 'நினைவூட்டல் & ஆடியோ',
    settings: 'அமைப்புகள்',
    addMother: 'புதிய பதிவு',
    online: 'ஆன்லைன்',
    offline: 'ஆஃப்லைன் பயன்முறை',
    syncing: 'ஒத்திசைக்கப்படுகிறது...',
    synced: 'தரவுத்தளம் ஒத்திசைக்கப்பட்டது',
    saveDraft: 'வரைவை சேமி',
    saveOffline: 'ஆஃப்லைனில் சேமி',
    submit: 'தாயை பதிவு செய்',
    back: 'பின்னால்',
    next: 'அடுத்து',
    priorityQueue: 'முன்னுரிமை வரிசை',
    immediateAttention: 'உடனடி கவனம் தேவை',
    reviewToday: 'இன்று மதிப்பாய்வு செய்',
    stable: 'நிலையான நிலை',
    taskEngine: 'தினசரி பணிகள்',
    geoCluster: 'கிராமப்புற வரைபடம்',
    voiceAssistant: 'குரல் உள்ளீடு',
    listening: 'பேச்சை கேட்கிறது...',
    processingVoice: 'குரல் பகுப்பாய்வு (NLP)...',
    confidence: 'நம்பிக்கை மதிப்பெண்',
    totalMothers: 'மொத்த தாய்மார்கள்',
    missedANC: 'தவறிய ANC வருகைகள்',
    emergencies: 'அவசர எச்சரிக்கைகள்',
    followups: 'நிலுவையில் உள்ளவை',
    todayVisits: 'இன்றைய வருகைகள்',
    secPersonal: '1. தனிப்பட்ட விவரங்கள்',
    secPregnancy: '2. கர்ப்ப விவரங்கள்',
    secMedical: '3. மருத்துவ விவரங்கள்',
    secEmergency: '4. அவசர கால விவரங்கள்',
    speakInput: 'உங்கள் மொழியில் பேச மைக் பொத்தானை அழுத்தவும்',
  },
  te: {
    dashboard: 'ఆశా డాష్‌బోర్డ్',
    mothers: 'గర్భిణీలు',
    highRisk: 'అధిక ప్రమాదం',
    visits: 'ఇంటి సందర్శన',
    insights: 'AI రిస్క్ అనలిటిక్స్',
    emergency: 'అత్యవసర కేంద్రం',
    appointments: 'అపాయింట్‌మెంట్లు',
    records: 'ఆరోగ్య రికార్డులు',
    analytics: 'విజువల్ అనలిటిక్స్',
    messages: 'రిమైండర్లు & ఆడియో',
    settings: 'సిస్టమ్ సెట్టింగులు',
    addMother: 'కొత్త రిజిస్ట్రేషన్',
    online: 'ఆన్‌లైన్',
    offline: 'ఆఫ్‌లైన్ మోడ్',
    syncing: 'సింక్ అవుతోంది...',
    synced: 'డేటాబేస్ సింక్ అయింది',
    saveDraft: 'డ్రాఫ్ట్ సేవ్ చేయి',
    saveOffline: 'ఆఫ్‌లైన్ సేవ్ చేయి',
    submit: 'రిజిస్టర్ చేయి',
    back: 'వెనుకకు',
    next: 'ముందుకు',
    priorityQueue: 'ప్రాధాన్యత క్యూ',
    immediateAttention: 'తక్షణ శ్రద్ధ అవసరం',
    reviewToday: 'ఈరోజు సమీక్షించు',
    stable: 'స్థిరమైన పరిస్థితి',
    taskEngine: 'దినసరి పనులు',
    geoCluster: 'గ్రామ మ్యాప్',
    voiceAssistant: 'వాయిస్ అసిస్టెంట్',
    listening: 'వాయిస్ వింటోంది...',
    processingVoice: 'వాయిస్ అనలిసిస్ (NLP)...',
    confidence: 'విశ్వసనీయత స్కోర్',
    totalMothers: 'మొత్తం తల్లులు',
    missedANC: 'మిస్సయిన ANC సందర్శనలు',
    emergencies: 'అత్యవసర హెచ్చరికలు',
    followups: 'బకాయి ఉన్న సందర్శనలు',
    todayVisits: 'ఇవాల్టి సందర్శనలు',
    secPersonal: '1. వ్యక్తిగత వివరాలు',
    secPregnancy: '2. గర్భధారణ వివరాలు',
    secMedical: '3. వైద్య సమాచారం',
    secEmergency: '4. అత్యవసర వివరాలు',
    speakInput: 'మీ భాషలో మాట్లాడటానికి మైక్ క్లిక్ చేయండి',
  },
};

// NLP speech simulation target database
export const voiceNLPSamples: Record<Language, Record<string, string>> = {
  en: {
    name: 'Priya Sharma',
    age: '26',
    husband: 'Rajesh Sharma',
    phone: '9845011223',
    address: 'Gandhi Nagar, Hosur',
    village: 'Hosur',
  },
  hi: {
    name: 'प्रिया शर्मा',
    age: '26',
    husband: 'राजेश शर्मा',
    phone: '9845011223',
    address: 'गांधी नगर, होसुर',
    village: 'होसुर',
  },
  kn: {
    name: 'ಪ್ರಿಯಾ ಶರ್ಮಾ',
    age: '26',
    husband: 'ರಾಜೇಶ್ ಶರ್ಮಾ',
    phone: '9845011223',
    address: 'ಗಾಂಧಿ ನಗರ, ಹೊಸೂರು',
    village: 'ಹೊಸೂರು',
  },
  ta: {
    name: 'பிரியா சர்மா',
    age: '26',
    husband: 'ராஜேஷ் சர்மா',
    phone: '9845011223',
    address: 'காந்தி நகர், ஓசூர்',
    village: 'ஓசூர்',
  },
  te: {
    name: 'ప్రియా శర్మ',
    age: '26',
    husband: 'రాజేష్ శర్మ',
    phone: '9845011223',
    address: 'గాంధీ నగర్, హోసూర్',
    village: 'హోసూర్',
  },
};
