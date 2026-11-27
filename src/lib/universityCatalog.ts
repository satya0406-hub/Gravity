import { getApiBaseUrl } from './utils';

export type AcademicRegion = 'India' | 'North America' | 'Europe' | 'Asia-Pacific';

export type StudyResourceCategory =
  | 'lecture_notes'
  | 'practice_pyqs'
  | 'lab_manuals'
  | 'summaries'
  | 'syllabus_assignments'
  | 'other';

export interface StudyResourceCategoryMeta {
  id: StudyResourceCategory;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}

export const STUDY_RESOURCE_CATEGORIES: StudyResourceCategoryMeta[] = [
  {
    id: 'lecture_notes',
    label: 'Lecture Notes & Study Notes',
    shortLabel: 'Lecture Notes',
    description: 'Class notes, unit handouts, PPT slides, and textbook study guides',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
  },
  {
    id: 'practice_pyqs',
    label: 'Practice Materials & Previous Papers (PYQs)',
    shortLabel: 'PYQs & Practice',
    description: 'End-semester question papers, midterms, quizzes, and solved problems',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
  },
  {
    id: 'lab_manuals',
    label: 'Lab Manuals & Practicals',
    shortLabel: 'Lab Manuals',
    description: 'Experiment records, lab manuals, viva questions, and code solutions',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
  },
  {
    id: 'summaries',
    label: 'Summaries & Cheat Sheets',
    shortLabel: 'Summaries',
    description: 'Condensed exam revision sheets, formula sheets, and quick guides',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
  },
  {
    id: 'syllabus_assignments',
    label: 'Syllabus & Assignments',
    shortLabel: 'Syllabus & Tasks',
    description: 'Official course syllabus, rubrics, project reports, and assignments',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
  },
  {
    id: 'other',
    label: 'Other Academic Material',
    shortLabel: 'Other',
    description: 'Reference books, thesis templates, seminar decks, and extra links',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
  },
];

export const ACADEMIC_YEAR_OPTIONS: string[] = [
  '2026/2027',
  '2025/2026',
  '2024/2025',
  '2023/2024',
  '2022/2023',
  '2021/2022',
  'Earlier',
];

export const ACADEMIC_REGIONS: Array<{ id: 'all' | AcademicRegion; label: string }> = [
  { id: 'all', label: 'All Regions' },
  { id: 'India', label: 'India' },
  { id: 'North America', label: 'North America' },
  { id: 'Europe', label: 'Europe' },
  { id: 'Asia-Pacific', label: 'Asia-Pacific' },
];

export interface SubjectCatalogItem {
  code: string;
  title: string;
  credits?: number;
  hasLab?: boolean;
  semester?: number;
  isAiGenerated?: boolean;
}

export interface DepartmentCatalogItem {
  id: string;
  name: string;
  shortName: string;
  degreeGroup: 'Engineering & Technology' | 'Computing & Sciences' | 'Business & Economics' | 'Law, Medicine & Humanities';
  semesters: number;
}

export interface UniversityCatalogItem {
  id: string;
  name: string;
  shortName: string;
  location: string;
  country: string;
  region: AcademicRegion;
  campuses?: string[];
  departmentIds: string[];
}

export interface CuratedResourceLink {
  id: string;
  title: string;
  description: string;
  url: string;
  category: StudyResourceCategory;
  provider: string;
}

export interface StudyResourceDoc {
  id: string;
  title: string;
  titleLower: string;
  description: string;
  category: StudyResourceCategory;
  academicYear: string;
  region?: string;
  country?: string;
  university: string;
  universityKey: string;
  universityLower: string;
  department: string;
  departmentKey: string;
  departmentLower: string;
  semester: string;
  semesterKey: string;
  semesterLower: string;
  subjectCode?: string;
  subjectCodeLower?: string;
  subjectName: string;
  subjectNameLower: string;
  subjectKey: string;
  fileName: string;
  fileType: string;
  fileExt: string;
  fileSize: number;
  pageCount: number;
  fileUrl?: string;
  fileDataUrl?: string;
  extractedText?: string;
  storagePath?: string;
  storageMode?: 'firestore_chunks' | 'firebase_storage' | 'inline' | 'external_link' | 'notes_only';
  chunkCount?: number;
  isManualEntry: boolean;
  sourceType: 'student_upload' | 'ai_generated' | 'curated';
  uploaderId: string;
  uploaderName: string;
  downloads: number;
  helpfulUpvotes: number;
  helpfulDownvotes: number;
  helpfulScore: number;
  createdAt?: any;
}

export interface CourseSearchEntry {
  universityId: string;
  universityName: string;
  universityShortName: string;
  departmentId: string;
  departmentName: string;
  departmentShortName: string;
  semesterNumber: number;
  semesterLabel: string;
  code: string;
  title: string;
  searchText: string;
}

export function normalizeCatalogKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 160);
}

export function getCategoryMeta(category: StudyResourceCategory): StudyResourceCategoryMeta {
  return STUDY_RESOURCE_CATEGORIES.find(c => c.id === category) || STUDY_RESOURCE_CATEGORIES[5];
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Text / Notes';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------------------------------------------------------------------------
// 28 Major Academic Departments & Degree Programs
// ---------------------------------------------------------------------------
export const DEPARTMENT_CATALOG: DepartmentCatalogItem[] = [
  // Engineering & Technology
  { id: 'cse', name: 'Computer Science & Engineering (CSE)', shortName: 'CSE', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'cse-aiml', name: 'CSE - Artificial Intelligence & Machine Learning (AI & ML)', shortName: 'CSE (AI & ML)', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'cse-ds', name: 'CSE - Data Science', shortName: 'CSE (DS)', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'cse-cyber', name: 'CSE - Cyber Security', shortName: 'CSE (Cyber)', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'it', name: 'Information Technology (IT)', shortName: 'IT', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'ece', name: 'Electronics & Communication Engineering (ECE)', shortName: 'ECE', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'eee', name: 'Electrical & Electronics Engineering (EEE)', shortName: 'EEE', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'mech', name: 'Mechanical Engineering', shortName: 'MECH', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'civil', name: 'Civil Engineering', shortName: 'CIVIL', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'aero', name: 'Aerospace Engineering', shortName: 'AERO', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'chem', name: 'Chemical Engineering', shortName: 'CHEM', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'biomed', name: 'Biomedical Engineering', shortName: 'BIOMED', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'mechatronics', name: 'Mechatronics & Robotics Engineering', shortName: 'MECHATRONICS', degreeGroup: 'Engineering & Technology', semesters: 8 },
  { id: 'biotech', name: 'Biotechnology Engineering', shortName: 'BIOTECH', degreeGroup: 'Engineering & Technology', semesters: 8 },

  // Computing & Sciences
  { id: 'bca', name: 'Bachelor of Computer Applications (BCA)', shortName: 'BCA', degreeGroup: 'Computing & Sciences', semesters: 6 },
  { id: 'mca', name: 'Master of Computer Applications (MCA)', shortName: 'MCA', degreeGroup: 'Computing & Sciences', semesters: 4 },
  { id: 'bsc-cs', name: 'B.Sc Computer Science', shortName: 'B.Sc CS', degreeGroup: 'Computing & Sciences', semesters: 6 },
  { id: 'bsc-stem', name: 'B.Sc Mathematics / Physics / Chemistry', shortName: 'B.Sc STEM', degreeGroup: 'Computing & Sciences', semesters: 6 },

  // Business & Economics
  { id: 'bba', name: 'Bachelor of Business Administration (BBA)', shortName: 'BBA', degreeGroup: 'Business & Economics', semesters: 6 },
  { id: 'mba', name: 'Master of Business Administration (MBA / Management)', shortName: 'MBA', degreeGroup: 'Business & Economics', semesters: 4 },
  { id: 'bcom', name: 'B.Com / Accounting & Finance', shortName: 'B.Com / Finance', degreeGroup: 'Business & Economics', semesters: 6 },
  { id: 'econ', name: 'Economics (B.A. / B.Sc Economics)', shortName: 'Economics', degreeGroup: 'Business & Economics', semesters: 6 },

  // Law, Medicine & Humanities
  { id: 'law', name: 'Law (LLB / BA LLB)', shortName: 'Law (LLB)', degreeGroup: 'Law, Medicine & Humanities', semesters: 8 },
  { id: 'medicine', name: 'Medicine / MBBS', shortName: 'Medicine / MBBS', degreeGroup: 'Law, Medicine & Humanities', semesters: 8 },
  { id: 'nursing', name: 'Nursing (B.Sc Nursing)', shortName: 'Nursing', degreeGroup: 'Law, Medicine & Humanities', semesters: 8 },
  { id: 'pharmacy', name: 'Pharmacy (B.Pharm)', shortName: 'Pharmacy', degreeGroup: 'Law, Medicine & Humanities', semesters: 8 },
  { id: 'psychology', name: 'Psychology (B.A. / B.Sc Psychology)', shortName: 'Psychology', degreeGroup: 'Law, Medicine & Humanities', semesters: 6 },
  { id: 'arts', name: 'Arts & Humanities', shortName: 'Arts & Humanities', degreeGroup: 'Law, Medicine & Humanities', semesters: 6 },
];

const ALL_DEPT_IDS = DEPARTMENT_CATALOG.map(d => d.id);
const TECH_CORE_IDS = [
  'cse', 'cse-aiml', 'cse-ds', 'cse-cyber', 'it', 'ece', 'eee',
  'mech', 'civil', 'aero', 'chem', 'biomed', 'mechatronics', 'biotech',
  'bca', 'mca', 'bsc-cs', 'bsc-stem', 'mba',
];
const COMPREHENSIVE_UNI_IDS = ALL_DEPT_IDS;
const GENERAL_ARTS_COMMERCE_IDS = [
  'cse', 'it', 'bca', 'mca', 'bsc-cs', 'bsc-stem',
  'bba', 'mba', 'bcom', 'econ', 'law', 'psychology', 'arts',
];

// ---------------------------------------------------------------------------
// 50 Pre-Seeded Studocu Universities (31 India + 19 Global)
// ---------------------------------------------------------------------------
export const UNIVERSITY_CATALOG: UniversityCatalogItem[] = [
  // INDIA (31)
  {
    id: 'srmist',
    name: 'SRM Institute of Science and Technology (SRMIST)',
    shortName: 'SRMIST',
    location: 'Chennai, Tamil Nadu',
    country: 'India',
    region: 'India',
    campuses: ['Kattankulathur', 'Ramapuram', 'Vadapalani', 'Delhi NCR', 'SRM AP'],
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'vit',
    name: 'Vellore Institute of Technology (VIT)',
    shortName: 'VIT',
    location: 'Vellore & Chennai, Tamil Nadu',
    country: 'India',
    region: 'India',
    campuses: ['Vellore', 'Chennai', 'VIT-AP', 'VIT Bhopal'],
    departmentIds: [
      'cse', 'cse-aiml', 'cse-ds', 'cse-cyber', 'it', 'ece', 'eee', 'mech', 'civil',
      'chem', 'biomed', 'mechatronics', 'biotech', 'bca', 'mca', 'bsc-cs', 'bba', 'mba', 'bcom', 'law',
    ],
  },
  {
    id: 'anna-university',
    name: 'Anna University',
    shortName: 'Anna Univ',
    location: 'Chennai, Tamil Nadu',
    country: 'India',
    region: 'India',
    departmentIds: TECH_CORE_IDS,
  },
  {
    id: 'jntuh',
    name: 'Jawaharlal Nehru Technological University Hyderabad (JNTUH)',
    shortName: 'JNTUH',
    location: 'Hyderabad, Telangana',
    country: 'India',
    region: 'India',
    departmentIds: [...TECH_CORE_IDS, 'pharmacy'],
  },
  {
    id: 'jntuk',
    name: 'Jawaharlal Nehru Technological University Kakinada (JNTUK)',
    shortName: 'JNTUK',
    location: 'Kakinada, Andhra Pradesh',
    country: 'India',
    region: 'India',
    departmentIds: [...TECH_CORE_IDS, 'pharmacy'],
  },
  {
    id: 'jntua',
    name: 'Jawaharlal Nehru Technological University Anantapur (JNTUA)',
    shortName: 'JNTUA',
    location: 'Anantapur, Andhra Pradesh',
    country: 'India',
    region: 'India',
    departmentIds: [...TECH_CORE_IDS, 'pharmacy'],
  },
  {
    id: 'vtu',
    name: 'Visvesvaraya Technological University (VTU)',
    shortName: 'VTU',
    location: 'Belagavi, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: TECH_CORE_IDS,
  },
  {
    id: 'mumbai-university',
    name: 'University of Mumbai',
    shortName: 'Mumbai Univ',
    location: 'Mumbai, Maharashtra',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'sppu',
    name: 'Savitribai Phule Pune University (SPPU)',
    shortName: 'SPPU Pune',
    location: 'Pune, Maharashtra',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'delhi-university',
    name: 'University of Delhi (DU)',
    shortName: 'DU',
    location: 'New Delhi',
    country: 'India',
    region: 'India',
    departmentIds: [...GENERAL_ARTS_COMMERCE_IDS, 'medicine', 'nursing'],
  },
  {
    id: 'iit-madras',
    name: 'Indian Institute of Technology Madras (IIT Madras)',
    shortName: 'IIT Madras',
    location: 'Chennai, Tamil Nadu',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'ece', 'eee', 'mech', 'civil', 'aero', 'chem', 'biomed', 'biotech', 'bsc-cs', 'bsc-stem', 'mba', 'econ'],
  },
  {
    id: 'iit-bombay',
    name: 'Indian Institute of Technology Bombay (IIT Bombay)',
    shortName: 'IIT Bombay',
    location: 'Mumbai, Maharashtra',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'ece', 'eee', 'mech', 'civil', 'aero', 'chem', 'biomed', 'bsc-stem', 'mba', 'econ'],
  },
  {
    id: 'iit-delhi',
    name: 'Indian Institute of Technology Delhi (IIT Delhi)',
    shortName: 'IIT Delhi',
    location: 'New Delhi',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'ece', 'eee', 'mech', 'civil', 'chem', 'biotech', 'bsc-stem', 'mba', 'econ'],
  },
  {
    id: 'iit-kharagpur',
    name: 'Indian Institute of Technology Kharagpur (IIT KGP)',
    shortName: 'IIT Kharagpur',
    location: 'Kharagpur, West Bengal',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'ece', 'eee', 'mech', 'civil', 'aero', 'chem', 'biotech', 'bsc-stem', 'mba', 'econ', 'law'],
  },
  {
    id: 'iit-kanpur',
    name: 'Indian Institute of Technology Kanpur (IIT Kanpur)',
    shortName: 'IIT Kanpur',
    location: 'Kanpur, Uttar Pradesh',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'ece', 'eee', 'mech', 'civil', 'aero', 'chem', 'biomed', 'bsc-stem', 'mba', 'econ'],
  },
  {
    id: 'nit-trichy',
    name: 'National Institute of Technology Tiruchirappalli (NIT Trichy)',
    shortName: 'NIT Trichy',
    location: 'Tiruchirappalli, Tamil Nadu',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'ece', 'eee', 'mech', 'civil', 'chem', 'mca', 'mba', 'bsc-stem'],
  },
  {
    id: 'nit-warangal',
    name: 'National Institute of Technology Warangal (NITW)',
    shortName: 'NIT Warangal',
    location: 'Warangal, Telangana',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'ece', 'eee', 'mech', 'civil', 'chem', 'biotech', 'mca', 'mba', 'bsc-stem'],
  },
  {
    id: 'nit-surathkal',
    name: 'National Institute of Technology Karnataka (NITK Surathkal)',
    shortName: 'NIT Surathkal',
    location: 'Mangaluru, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'it', 'ece', 'eee', 'mech', 'civil', 'chem', 'mca', 'mba'],
  },
  {
    id: 'bits-pilani',
    name: 'Birla Institute of Technology and Science, Pilani (BITS Pilani)',
    shortName: 'BITS Pilani',
    location: 'Pilani, Goa & Hyderabad',
    country: 'India',
    region: 'India',
    campuses: ['Pilani', 'Goa', 'Hyderabad', 'Dubai'],
    departmentIds: ['cse', 'ece', 'eee', 'mech', 'civil', 'chem', 'pharmacy', 'bsc-stem', 'econ', 'mba'],
  },
  {
    id: 'mahe',
    name: 'Manipal Academy of Higher Education (MAHE)',
    shortName: 'Manipal (MAHE)',
    location: 'Manipal, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'amrita',
    name: 'Amrita Vishwa Vidyapeetham',
    shortName: 'Amrita Univ',
    location: 'Coimbatore, Amritapuri & Bengaluru',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'kl-university',
    name: 'Koneru Lakshmaiah Education Foundation (KL University)',
    shortName: 'KL University',
    location: 'Vijayawada & Hyderabad',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'cse-cyber', 'it', 'ece', 'eee', 'mech', 'civil', 'biotech', 'bca', 'mca', 'bba', 'mba', 'bcom', 'law', 'pharmacy'],
  },
  {
    id: 'osmania-university',
    name: 'Osmania University',
    shortName: 'Osmania Univ',
    location: 'Hyderabad, Telangana',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'christ-university',
    name: 'Christ (Deemed to be University)',
    shortName: 'Christ Univ',
    location: 'Bengaluru, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'it', 'ece', 'mech', 'civil', 'bca', 'mca', 'bsc-cs', 'bsc-stem', 'bba', 'mba', 'bcom', 'econ', 'law', 'psychology', 'arts'],
  },
  {
    id: 'symbiosis',
    name: 'Symbiosis International (Deemed University)',
    shortName: 'Symbiosis (SIU)',
    location: 'Pune, Maharashtra',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'it', 'ece', 'mech', 'civil', 'bca', 'bba', 'mba', 'bcom', 'econ', 'law', 'medicine', 'psychology', 'arts'],
  },
  {
    id: 'chandigarh-university',
    name: 'Chandigarh University',
    shortName: 'Chandigarh Univ',
    location: 'Mohali, Punjab',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'lpu',
    name: 'Lovely Professional University (LPU)',
    shortName: 'LPU',
    location: 'Phagwara, Punjab',
    country: 'India',
    region: 'India',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'thapar',
    name: 'Thapar Institute of Engineering & Technology (TIET)',
    shortName: 'Thapar Univ',
    location: 'Patiala, Punjab',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'ece', 'eee', 'mech', 'civil', 'chem', 'biomed', 'mechatronics', 'biotech', 'mca', 'mba', 'bsc-stem'],
  },
  {
    id: 'pes-university',
    name: 'PES University',
    shortName: 'PES Univ',
    location: 'Bengaluru, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'ece', 'eee', 'mech', 'biotech', 'bca', 'mca', 'bba', 'mba', 'bcom', 'law', 'pharmacy', 'psychology'],
  },
  {
    id: 'rvce',
    name: 'RV College of Engineering (RVCE)',
    shortName: 'RVCE',
    location: 'Bengaluru, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'cse-cyber', 'it', 'ece', 'eee', 'mech', 'civil', 'aero', 'chem', 'biotech', 'mca'],
  },
  {
    id: 'bmsce',
    name: 'BMS College of Engineering (BMSCE)',
    shortName: 'BMSCE',
    location: 'Bengaluru, Karnataka',
    country: 'India',
    region: 'India',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'it', 'ece', 'eee', 'mech', 'civil', 'aero', 'chem', 'biotech', 'mca', 'mba'],
  },

  // NORTH AMERICA (9)
  {
    id: 'uoft',
    name: 'University of Toronto (UofT)',
    shortName: 'U of Toronto',
    location: 'Toronto, Ontario',
    country: 'Canada',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'ubc',
    name: 'University of British Columbia (UBC)',
    shortName: 'UBC',
    location: 'Vancouver, BC',
    country: 'Canada',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'mcgill',
    name: 'McGill University',
    shortName: 'McGill',
    location: 'Montreal, Quebec',
    country: 'Canada',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'asu',
    name: 'Arizona State University (ASU)',
    shortName: 'ASU',
    location: 'Tempe, Arizona',
    country: 'United States',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'uf',
    name: 'University of Florida (UF)',
    shortName: 'U of Florida',
    location: 'Gainesville, Florida',
    country: 'United States',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'ut-austin',
    name: 'University of Texas at Austin (UT Austin)',
    shortName: 'UT Austin',
    location: 'Austin, Texas',
    country: 'United States',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'umich',
    name: 'University of Michigan (UMich)',
    shortName: 'U of Michigan',
    location: 'Ann Arbor, Michigan',
    country: 'United States',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'ucla',
    name: 'University of California, Los Angeles (UCLA)',
    shortName: 'UCLA',
    location: 'Los Angeles, California',
    country: 'United States',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'nyu',
    name: 'New York University (NYU)',
    shortName: 'NYU',
    location: 'New York, NY',
    country: 'United States',
    region: 'North America',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },

  // EUROPE (6)
  {
    id: 'ucl',
    name: 'University College London (UCL)',
    shortName: 'UCL',
    location: 'London',
    country: 'United Kingdom',
    region: 'Europe',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'manchester',
    name: 'University of Manchester',
    shortName: 'U of Manchester',
    location: 'Manchester',
    country: 'United Kingdom',
    region: 'Europe',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'kcl',
    name: "King's College London (KCL)",
    shortName: "King's College",
    location: 'London',
    country: 'United Kingdom',
    region: 'Europe',
    departmentIds: ['cse', 'cse-aiml', 'ece', 'biomed', 'bsc-cs', 'bsc-stem', 'bba', 'mba', 'bcom', 'econ', 'law', 'medicine', 'nursing', 'pharmacy', 'psychology', 'arts'],
  },
  {
    id: 'uva',
    name: 'University of Amsterdam (UvA)',
    shortName: 'UvA',
    location: 'Amsterdam',
    country: 'Netherlands',
    region: 'Europe',
    departmentIds: ['cse', 'cse-aiml', 'cse-ds', 'bsc-cs', 'bsc-stem', 'bba', 'mba', 'bcom', 'econ', 'law', 'medicine', 'psychology', 'arts'],
  },
  {
    id: 'eur',
    name: 'Erasmus University Rotterdam (EUR)',
    shortName: 'Erasmus Univ',
    location: 'Rotterdam',
    country: 'Netherlands',
    region: 'Europe',
    departmentIds: ['cse-ds', 'bba', 'mba', 'bcom', 'econ', 'law', 'medicine', 'psychology', 'arts'],
  },
  {
    id: 'tudelft',
    name: 'Delft University of Technology (TU Delft)',
    shortName: 'TU Delft',
    location: 'Delft',
    country: 'Netherlands',
    region: 'Europe',
    departmentIds: TECH_CORE_IDS,
  },

  // ASIA-PACIFIC (4)
  {
    id: 'unimelb',
    name: 'University of Melbourne',
    shortName: 'UniMelb',
    location: 'Melbourne, Victoria',
    country: 'Australia',
    region: 'Asia-Pacific',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'usyd',
    name: 'University of Sydney',
    shortName: 'USYD',
    location: 'Sydney, NSW',
    country: 'Australia',
    region: 'Asia-Pacific',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'monash',
    name: 'Monash University',
    shortName: 'Monash',
    location: 'Melbourne, Victoria',
    country: 'Australia',
    region: 'Asia-Pacific',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
  {
    id: 'nus',
    name: 'National University of Singapore (NUS)',
    shortName: 'NUS',
    location: 'Singapore',
    country: 'Singapore',
    region: 'Asia-Pacific',
    departmentIds: COMPREHENSIVE_UNI_IDS,
  },
];

// ---------------------------------------------------------------------------
// Standard Semester-Wise Curriculum Maps (28 Departments)
// ---------------------------------------------------------------------------
type SemesterSubjectsMap = Record<number, SubjectCatalogItem[]>;

const COMMON_ENG_SEM1: SubjectCatalogItem[] = [
  { code: 'MA101', title: 'Calculus and Linear Algebra', credits: 4 },
  { code: 'PH101', title: 'Engineering Physics', credits: 4, hasLab: true },
  { code: 'CY101', title: 'Engineering Chemistry', credits: 4, hasLab: true },
  { code: 'CS101', title: 'Programming for Problem Solving (C / Python)', credits: 4, hasLab: true },
  { code: 'ME101', title: 'Engineering Graphics and Design', credits: 3, hasLab: true },
  { code: 'HS101', title: 'Communicative English', credits: 2 },
];

const COMMON_ENG_SEM2: SubjectCatalogItem[] = [
  { code: 'MA102', title: 'Advanced Calculus and Differential Equations', credits: 4 },
  { code: 'EE102', title: 'Basic Electrical and Electronics Engineering', credits: 4, hasLab: true },
  { code: 'CS102', title: 'Object Oriented Design and Programming', credits: 4, hasLab: true },
  { code: 'PH102', title: 'Semiconductor Physics and Computational Methods', credits: 4, hasLab: true },
  { code: 'ES102', title: 'Environmental Science and Sustainability', credits: 2 },
];

const STANDARD_DEPARTMENT_SUBJECTS: Record<string, SemesterSubjectsMap> = {
  cse: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'CS201', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
      { code: 'CS202', title: 'Computer Organization and Architecture', credits: 4 },
      { code: 'CS203', title: 'Operating Systems', credits: 4, hasLab: true },
      { code: 'CS204', title: 'Discrete Mathematics and Graph Theory', credits: 4 },
      { code: 'CS205', title: 'Digital Logic and Systems Design', credits: 3, hasLab: true },
    ],
    4: [
      { code: 'CS206', title: 'Design and Analysis of Algorithms', credits: 4, hasLab: true },
      { code: 'CS207', title: 'Database Management Systems (DBMS)', credits: 4, hasLab: true },
      { code: 'CS208', title: 'Probability and Queueing Theory', credits: 4 },
      { code: 'CS209', title: 'Artificial Intelligence Foundations', credits: 3, hasLab: true },
      { code: 'CS210', title: 'Software Engineering and Project Management', credits: 3 },
    ],
    5: [
      { code: 'CS301', title: 'Computer Networks', credits: 4, hasLab: true },
      { code: 'CS302', title: 'Formal Language and Automata Theory', credits: 3 },
      { code: 'CS303', title: 'Machine Learning', credits: 4, hasLab: true },
      { code: 'CS304', title: 'Full Stack Web Development', credits: 3, hasLab: true },
      { code: 'CS305', title: 'Cryptography and Network Security', credits: 3 },
    ],
    6: [
      { code: 'CS306', title: 'Compiler Design', credits: 4, hasLab: true },
      { code: 'CS307', title: 'Cloud Computing and Distributed Systems', credits: 3, hasLab: true },
      { code: 'CS308', title: 'Data Science and Big Data Analytics', credits: 3, hasLab: true },
      { code: 'CS309', title: 'Internet of Things (IoT)', credits: 3, hasLab: true },
      { code: 'CS310', title: 'Deep Learning and Neural Networks', credits: 3 },
    ],
    7: [
      { code: 'CS401', title: 'Natural Language Processing (NLP)', credits: 3 },
      { code: 'CS402', title: 'Information Security and Ethical Hacking', credits: 3, hasLab: true },
      { code: 'CS403', title: 'DevOps, Microservices & MLOps', credits: 3 },
      { code: 'CS404', title: 'Minor Project / Capstone Phase I', credits: 4 },
    ],
    8: [
      { code: 'CS405', title: 'Major Project / Industrial Internship', credits: 10 },
      { code: 'CS406', title: 'Professional Ethics and Technical Seminar', credits: 2 },
    ],
  },
  'cse-aiml': {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'AI201', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
      { code: 'AI202', title: 'Foundations of Artificial Intelligence', credits: 4, hasLab: true },
      { code: 'AI203', title: 'Operating Systems', credits: 4, hasLab: true },
      { code: 'AI204', title: 'Discrete Mathematics & Linear Algebra for AI', credits: 4 },
      { code: 'AI205', title: 'Computer Organization and Architecture', credits: 3 },
    ],
    4: [
      { code: 'AI206', title: 'Machine Learning Algorithms', credits: 4, hasLab: true },
      { code: 'AI207', title: 'Database Management Systems', credits: 4, hasLab: true },
      { code: 'AI208', title: 'Design and Analysis of Algorithms', credits: 4, hasLab: true },
      { code: 'AI209', title: 'Probability, Statistics and Stochastic Processes', credits: 4 },
    ],
    5: [
      { code: 'AI301', title: 'Deep Learning Architectures', credits: 4, hasLab: true },
      { code: 'AI302', title: 'Computer Vision and Image Processing', credits: 4, hasLab: true },
      { code: 'AI303', title: 'Computer Networks', credits: 3, hasLab: true },
      { code: 'AI304', title: 'Knowledge Representation and Reasoning', credits: 3 },
    ],
    6: [
      { code: 'AI305', title: 'Natural Language Processing & Large Language Models', credits: 4, hasLab: true },
      { code: 'AI306', title: 'Reinforcement Learning', credits: 3, hasLab: true },
      { code: 'AI307', title: 'Generative AI and Diffusion Models', credits: 3, hasLab: true },
      { code: 'AI308', title: 'Cloud ML and MLOps Pipelines', credits: 3 },
    ],
    7: [
      { code: 'AI401', title: 'AI Ethics, Fairness and Explainable AI', credits: 3 },
      { code: 'AI402', title: 'Edge AI and Robotics Perception', credits: 3, hasLab: true },
      { code: 'AI403', title: 'AI Capstone Project Phase I', credits: 4 },
    ],
    8: [
      { code: 'AI404', title: 'AI Research / Industry Major Project', credits: 10 },
      { code: 'AI405', title: 'Seminar on Emerging AI Systems', credits: 2 },
    ],
  },
  'cse-ds': {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'DS201', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
      { code: 'DS202', title: 'Foundations of Data Science with Python', credits: 4, hasLab: true },
      { code: 'DS203', title: 'Probability and Statistical Inference', credits: 4 },
      { code: 'DS204', title: 'Operating Systems', credits: 3, hasLab: true },
    ],
    4: [
      { code: 'DS205', title: 'Database Management Systems & SQL', credits: 4, hasLab: true },
      { code: 'DS206', title: 'Data Mining and Data Warehousing', credits: 4, hasLab: true },
      { code: 'DS207', title: 'Design and Analysis of Algorithms', credits: 4 },
      { code: 'DS208', title: 'Exploratory Data Analysis and Visualization', credits: 3, hasLab: true },
    ],
    5: [
      { code: 'DS301', title: 'Big Data Analytics (Hadoop & Spark)', credits: 4, hasLab: true },
      { code: 'DS302', title: 'Statistical Machine Learning', credits: 4, hasLab: true },
      { code: 'DS303', title: 'Time Series Forecasting and Econometrics', credits: 3 },
      { code: 'DS304', title: 'NoSQL Databases and Data Engineering', credits: 3, hasLab: true },
    ],
    6: [
      { code: 'DS305', title: 'Deep Learning for Data Science', credits: 4, hasLab: true },
      { code: 'DS306', title: 'Natural Language Processing & Text Analytics', credits: 3, hasLab: true },
      { code: 'DS307', title: 'Cloud Data Warehousing and ETL', credits: 3 },
    ],
    7: [
      { code: 'DS401', title: 'Recommender Systems and Graph Analytics', credits: 3 },
      { code: 'DS402', title: 'Data Privacy, Governance and Ethics', credits: 3 },
      { code: 'DS403', title: 'Data Science Capstone Phase I', credits: 4 },
    ],
    8: [
      { code: 'DS404', title: 'Data Science Major Project / Internship', credits: 10 },
    ],
  },
  'cse-cyber': {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'CYB201', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
      { code: 'CYB202', title: 'Operating Systems & Linux Internals', credits: 4, hasLab: true },
      { code: 'CYB203', title: 'Discrete Mathematics & Number Theory', credits: 4 },
      { code: 'CYB204', title: 'Foundations of Cyber Security', credits: 3 },
    ],
    4: [
      { code: 'CYB205', title: 'Applied Cryptography', credits: 4, hasLab: true },
      { code: 'CYB206', title: 'Computer Networks and Protocols', credits: 4, hasLab: true },
      { code: 'CYB207', title: 'Database Security and Management', credits: 4, hasLab: true },
    ],
    5: [
      { code: 'CYB301', title: 'Ethical Hacking & Penetration Testing', credits: 4, hasLab: true },
      { code: 'CYB302', title: 'Web Application & API Security', credits: 4, hasLab: true },
      { code: 'CYB303', title: 'Malware Analysis and Reverse Engineering', credits: 3, hasLab: true },
    ],
    6: [
      { code: 'CYB304', title: 'Digital Forensics and Incident Response', credits: 4, hasLab: true },
      { code: 'CYB305', title: 'Cloud & Zero-Trust Network Security', credits: 3 },
      { code: 'CYB306', title: 'Blockchain Security and Smart Contracts', credits: 3 },
    ],
    7: [
      { code: 'CYB401', title: 'Security Operations Center (SOC) & SIEM', credits: 3, hasLab: true },
      { code: 'CYB402', title: 'Cyber Law, Compliance and Risk Management', credits: 3 },
      { code: 'CYB403', title: 'Cyber Security Project Phase I', credits: 4 },
    ],
    8: [
      { code: 'CYB404', title: 'Major Security Project / Internship', credits: 10 },
    ],
  },
  it: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'IT201', title: 'Data Structures and Object Oriented Programming', credits: 4, hasLab: true },
      { code: 'IT202', title: 'Digital Principles and Computer Organization', credits: 4 },
      { code: 'IT203', title: 'Operating Systems', credits: 4, hasLab: true },
      { code: 'IT204', title: 'Discrete Mathematics', credits: 4 },
    ],
    4: [
      { code: 'IT205', title: 'Database Management Systems', credits: 4, hasLab: true },
      { code: 'IT206', title: 'Design and Analysis of Algorithms', credits: 4, hasLab: true },
      { code: 'IT207', title: 'Web Technologies and UI Engineering', credits: 4, hasLab: true },
      { code: 'IT208', title: 'Software Engineering', credits: 3 },
    ],
    5: [
      { code: 'IT301', title: 'Computer Networks', credits: 4, hasLab: true },
      { code: 'IT302', title: 'Full Stack Application Development', credits: 4, hasLab: true },
      { code: 'IT303', title: 'Information Security and Cryptography', credits: 3 },
      { code: 'IT304', title: 'Machine Learning and Data Analytics', credits: 3, hasLab: true },
    ],
    6: [
      { code: 'IT305', title: 'Cloud Computing and Virtualization', credits: 4, hasLab: true },
      { code: 'IT306', title: 'Mobile Application Development', credits: 3, hasLab: true },
      { code: 'IT307', title: 'Enterprise Resource Planning & Agile DevOps', credits: 3 },
    ],
    7: [
      { code: 'IT401', title: 'Human Computer Interaction (HCI)', credits: 3 },
      { code: 'IT402', title: 'Software Testing and Quality Assurance', credits: 3, hasLab: true },
      { code: 'IT403', title: 'Minor Project Phase I', credits: 4 },
    ],
    8: [
      { code: 'IT404', title: 'Major Project / Industrial Training', credits: 10 },
    ],
  },
  ece: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'EC201', title: 'Electronic Devices and Circuits', credits: 4, hasLab: true },
      { code: 'EC202', title: 'Digital System Design', credits: 4, hasLab: true },
      { code: 'EC203', title: 'Signals and Systems', credits: 4 },
      { code: 'EC204', title: 'Network Analysis and Synthesis', credits: 3 },
    ],
    4: [
      { code: 'EC205', title: 'Analog Integrated Circuits', credits: 4, hasLab: true },
      { code: 'EC206', title: 'Electromagnetic Fields and Transmission Lines', credits: 4 },
      { code: 'EC207', title: 'Communication Theory (Analog & Digital)', credits: 4, hasLab: true },
      { code: 'EC208', title: 'Control Systems Engineering', credits: 3 },
    ],
    5: [
      { code: 'EC301', title: 'Digital Signal Processing (DSP)', credits: 4, hasLab: true },
      { code: 'EC302', title: 'Microprocessors and Microcontrollers', credits: 4, hasLab: true },
      { code: 'EC303', title: 'VLSI Design', credits: 4, hasLab: true },
      { code: 'EC304', title: 'Antennas and Wave Propagation', credits: 3 },
    ],
    6: [
      { code: 'EC305', title: 'Embedded Systems and RTOS', credits: 4, hasLab: true },
      { code: 'EC306', title: 'Wireless and Cellular Communications (4G/5G)', credits: 4 },
      { code: 'EC307', title: 'Microwave and Optical Communication', credits: 3, hasLab: true },
    ],
    7: [
      { code: 'EC401', title: 'Satellite Communication and Radar Systems', credits: 3 },
      { code: 'EC402', title: 'IoT Hardware and Sensor Networks', credits: 3, hasLab: true },
      { code: 'EC403', title: 'Project Work Phase I', credits: 4 },
    ],
    8: [{ code: 'EC404', title: 'Major Project / Industrial Internship', credits: 10 }],
  },
  eee: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'EE201', title: 'Electric Circuit Analysis', credits: 4, hasLab: true },
      { code: 'EE202', title: 'Electrical Machines I (DC & Transformers)', credits: 4, hasLab: true },
      { code: 'EE203', title: 'Electromagnetic Field Theory', credits: 4 },
      { code: 'EE204', title: 'Analog and Digital Electronics', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'EE205', title: 'Electrical Machines II (AC Machines)', credits: 4, hasLab: true },
      { code: 'EE206', title: 'Power Generation, Transmission & Distribution', credits: 4 },
      { code: 'EE207', title: 'Linear Control Systems', credits: 4, hasLab: true },
      { code: 'EE208', title: 'Electrical Measurements and Instrumentation', credits: 3, hasLab: true },
    ],
    5: [
      { code: 'EE301', title: 'Power Electronics', credits: 4, hasLab: true },
      { code: 'EE302', title: 'Power System Analysis', credits: 4, hasLab: true },
      { code: 'EE303', title: 'Microcontrollers and Embedded Applications', credits: 3, hasLab: true },
    ],
    6: [
      { code: 'EE304', title: 'Switchgear and Power System Protection', credits: 4 },
      { code: 'EE305', title: 'Electric Drives and Electric Vehicles', credits: 4, hasLab: true },
      { code: 'EE306', title: 'Renewable Energy and Smart Grids', credits: 3 },
    ],
    7: [
      { code: 'EE401', title: 'High Voltage Engineering', credits: 3 },
      { code: 'EE402', title: 'Power System Operation and Control', credits: 3 },
      { code: 'EE403', title: 'Project Work Phase I', credits: 4 },
    ],
    8: [{ code: 'EE404', title: 'Major Project / Internship', credits: 10 }],
  },
  mech: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'ME201', title: 'Engineering Thermodynamics', credits: 4 },
      { code: 'ME202', title: 'Strength of Materials (Mechanics of Solids)', credits: 4, hasLab: true },
      { code: 'ME203', title: 'Fluid Mechanics and Hydraulic Machines', credits: 4, hasLab: true },
      { code: 'ME204', title: 'Materials Science and Metallurgy', credits: 3, hasLab: true },
    ],
    4: [
      { code: 'ME205', title: 'Kinematics of Machinery', credits: 4 },
      { code: 'ME206', title: 'Manufacturing Technology and Machining', credits: 4, hasLab: true },
      { code: 'ME207', title: 'Applied Thermal Engineering', credits: 4, hasLab: true },
      { code: 'ME208', title: 'Metrology and Mechanical Measurements', credits: 3, hasLab: true },
    ],
    5: [
      { code: 'ME301', title: 'Heat and Mass Transfer', credits: 4, hasLab: true },
      { code: 'ME302', title: 'Dynamics of Machinery', credits: 4, hasLab: true },
      { code: 'ME303', title: 'Design of Machine Elements', credits: 4 },
    ],
    6: [
      { code: 'ME304', title: 'Finite Element Analysis (FEA)', credits: 4, hasLab: true },
      { code: 'ME305', title: 'CAD / CAM and Additive Manufacturing', credits: 4, hasLab: true },
      { code: 'ME306', title: 'Mechatronics and Industrial Automation', credits: 3 },
    ],
    7: [
      { code: 'ME401', title: 'Automobile Engineering and EV Powertrains', credits: 3 },
      { code: 'ME402', title: 'Operations Research and Supply Chain', credits: 3 },
      { code: 'ME403', title: 'Project Work Phase I', credits: 4 },
    ],
    8: [{ code: 'ME404', title: 'Major Project / Industrial Training', credits: 10 }],
  },
  civil: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'CE201', title: 'Mechanics of Solids', credits: 4, hasLab: true },
      { code: 'CE202', title: 'Surveying and Geomatics', credits: 4, hasLab: true },
      { code: 'CE203', title: 'Fluid Mechanics', credits: 4, hasLab: true },
      { code: 'CE204', title: 'Building Materials and Construction Technology', credits: 3 },
    ],
    4: [
      { code: 'CE205', title: 'Structural Analysis I', credits: 4 },
      { code: 'CE206', title: 'Geotechnical Engineering I (Soil Mechanics)', credits: 4, hasLab: true },
      { code: 'CE207', title: 'Concrete Technology', credits: 3, hasLab: true },
      { code: 'CE208', title: 'Engineering Hydrology and Water Resources', credits: 3 },
    ],
    5: [
      { code: 'CE301', title: 'Design of Reinforced Concrete Structures (RCC)', credits: 4 },
      { code: 'CE302', title: 'Transportation and Highway Engineering', credits: 4, hasLab: true },
      { code: 'CE303', title: 'Environmental Engineering (Water & Wastewater)', credits: 4, hasLab: true },
    ],
    6: [
      { code: 'CE304', title: 'Design of Steel Structures', credits: 4 },
      { code: 'CE305', title: 'Foundation Engineering', credits: 4 },
      { code: 'CE306', title: 'Estimation, Costing and Construction Management', credits: 3 },
    ],
    7: [
      { code: 'CE401', title: 'Earthquake Resistant Structural Design', credits: 3 },
      { code: 'CE402', title: 'GIS and Remote Sensing in Civil Engineering', credits: 3, hasLab: true },
      { code: 'CE403', title: 'Project Phase I', credits: 4 },
    ],
    8: [{ code: 'CE404', title: 'Major Project / Field Internship', credits: 10 }],
  },
  aero: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'AE201', title: 'Introduction to Aerospace Engineering', credits: 3 },
      { code: 'AE202', title: 'Aerospace Thermodynamics & Fluid Mechanics', credits: 4, hasLab: true },
      { code: 'AE203', title: 'Mechanics of Aerospace Solids', credits: 4 },
    ],
    4: [
      { code: 'AE204', title: 'Low-Speed Aerodynamics', credits: 4, hasLab: true },
      { code: 'AE205', title: 'Aircraft Structures I', credits: 4, hasLab: true },
      { code: 'AE206', title: 'Aircraft Propulsion I', credits: 4 },
    ],
    5: [
      { code: 'AE301', title: 'High-Speed Compressible Aerodynamics', credits: 4, hasLab: true },
      { code: 'AE302', title: 'Flight Mechanics and Stability', credits: 4 },
      { code: 'AE303', title: 'Rocket Propulsion and Space Dynamics', credits: 4 },
    ],
    6: [
      { code: 'AE304', title: 'Computational Fluid Dynamics (CFD)', credits: 4, hasLab: true },
      { code: 'AE305', title: 'Avionics and Flight Control Systems', credits: 4, hasLab: true },
      { code: 'AE306', title: 'Orbital Mechanics and Spacecraft Design', credits: 3 },
    ],
    7: [
      { code: 'AE401', title: 'Composite Materials for Aerospace', credits: 3 },
      { code: 'AE402', title: 'Aircraft Design Capstone Phase I', credits: 4 },
    ],
    8: [{ code: 'AE403', title: 'Major Aerospace Project / Internship', credits: 10 }],
  },
  chem: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'CH201', title: 'Chemical Process Calculations', credits: 4 },
      { code: 'CH202', title: 'Momentum Transfer (Fluid Mechanics)', credits: 4, hasLab: true },
      { code: 'CH203', title: 'Chemical Engineering Thermodynamics I', credits: 4 },
    ],
    4: [
      { code: 'CH204', title: 'Heat Transfer Operations', credits: 4, hasLab: true },
      { code: 'CH205', title: 'Mass Transfer I', credits: 4, hasLab: true },
      { code: 'CH206', title: 'Mechanical Unit Operations', credits: 3, hasLab: true },
    ],
    5: [
      { code: 'CH301', title: 'Chemical Reaction Engineering I', credits: 4, hasLab: true },
      { code: 'CH302', title: 'Mass Transfer II (Distillation & Extraction)', credits: 4, hasLab: true },
      { code: 'CH303', title: 'Process Dynamics and Control', credits: 4, hasLab: true },
    ],
    6: [
      { code: 'CH304', title: 'Chemical Reaction Engineering II', credits: 4 },
      { code: 'CH305', title: 'Process Equipment Design and Economics', credits: 4 },
      { code: 'CH306', title: 'Transport Phenomena', credits: 4 },
    ],
    7: [
      { code: 'CH401', title: 'Process Safety and Plant Design', credits: 3 },
      { code: 'CH402', title: 'Petrochemical and Polymer Engineering', credits: 3 },
    ],
    8: [{ code: 'CH403', title: 'Major Chemical Plant Design Project', credits: 10 }],
  },
  biomed: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'BM201', title: 'Human Anatomy and Physiology', credits: 4, hasLab: true },
      { code: 'BM202', title: 'Biomedical Sensors and Transducers', credits: 4, hasLab: true },
      { code: 'BM203', title: 'Analog and Digital Circuits for Medicine', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'BM204', title: 'Biomedical Instrumentation', credits: 4, hasLab: true },
      { code: 'BM205', title: 'Biomechanics and Biomaterials', credits: 4 },
      { code: 'BM206', title: 'Biomedical Signals and Systems', credits: 4 },
    ],
    5: [
      { code: 'BM301', title: 'Medical Imaging Systems (MRI, CT, Ultrasound)', credits: 4, hasLab: true },
      { code: 'BM302', title: 'Biomedical Digital Signal Processing', credits: 4, hasLab: true },
      { code: 'BM303', title: 'Diagnostic and Therapeutic Equipment', credits: 3 },
    ],
    6: [
      { code: 'BM304', title: 'Rehabilitation Engineering and Prosthetics', credits: 3 },
      { code: 'BM305', title: 'Hospital Management and Clinical Engineering', credits: 3 },
      { code: 'BM306', title: 'AI in Healthcare and Medical Image Analysis', credits: 3, hasLab: true },
    ],
    7: [{ code: 'BM401', title: 'Regulatory Affairs & Medical Device Design', credits: 4 }],
    8: [{ code: 'BM402', title: 'Clinical Internship / Major Project', credits: 10 }],
  },
  mechatronics: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'MT201', title: 'Sensors, Actuators and Signal Conditioning', credits: 4, hasLab: true },
      { code: 'MT202', title: 'Mechanics of Solids and Kinematics', credits: 4 },
      { code: 'MT203', title: 'Digital Electronics and Microcontrollers', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'MT204', title: 'Fluid Power (Hydraulics & Pneumatics)', credits: 4, hasLab: true },
      { code: 'MT205', title: 'Control Systems Engineering', credits: 4, hasLab: true },
      { code: 'MT206', title: 'Power Electronics and Drives', credits: 4, hasLab: true },
    ],
    5: [
      { code: 'MT301', title: 'Robotics Kinematics, Dynamics & Control', credits: 4, hasLab: true },
      { code: 'MT302', title: 'PLC, SCADA and Industrial Automation', credits: 4, hasLab: true },
      { code: 'MT303', title: 'Embedded Systems Design', credits: 4, hasLab: true },
    ],
    6: [
      { code: 'MT304', title: 'Autonomous Mobile Robots and ROS2', credits: 4, hasLab: true },
      { code: 'MT305', title: 'Computer Vision for Robotics', credits: 3, hasLab: true },
      { code: 'MT306', title: 'MEMS and Smart Materials', credits: 3 },
    ],
    7: [{ code: 'MT401', title: 'Robotics Systems Integration Phase I', credits: 4 }],
    8: [{ code: 'MT402', title: 'Major Robotics / Mechatronics Project', credits: 10 }],
  },
  biotech: {
    1: COMMON_ENG_SEM1,
    2: COMMON_ENG_SEM2,
    3: [
      { code: 'BT201', title: 'Biochemistry and Metabolism', credits: 4, hasLab: true },
      { code: 'BT202', title: 'Cell Biology and Genetics', credits: 4, hasLab: true },
      { code: 'BT203', title: 'Microbiology', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'BT204', title: 'Molecular Biology and Genetic Engineering', credits: 4, hasLab: true },
      { code: 'BT205', title: 'Bioprocess Principles and Calculations', credits: 4 },
      { code: 'BT206', title: 'Immunology', credits: 3, hasLab: true },
    ],
    5: [
      { code: 'BT301', title: 'Bioprocess Engineering & Bioreactor Design', credits: 4, hasLab: true },
      { code: 'BT302', title: 'Bioinformatics and Computational Genomics', credits: 4, hasLab: true },
      { code: 'BT303', title: 'Enzyme Technology and Protein Engineering', credits: 3 },
    ],
    6: [
      { code: 'BT304', title: 'Downstream Processing and Bioseparations', credits: 4, hasLab: true },
      { code: 'BT305', title: 'Plant and Animal Biotechnology', credits: 3, hasLab: true },
      { code: 'BT306', title: 'Biopharmaceuticals and Clinical Trials', credits: 3 },
    ],
    7: [{ code: 'BT401', title: 'Biosafety, Bioethics & IPR', credits: 3 }],
    8: [{ code: 'BT402', title: 'Major Research Dissertation / Internship', credits: 10 }],
  },

  // Computing & Sciences
  bca: {
    1: [
      { code: 'BCA101', title: 'Programming in C and Problem Solving', credits: 4, hasLab: true },
      { code: 'BCA102', title: 'Computer Fundamentals and Digital Logic', credits: 4 },
      { code: 'BCA103', title: 'Discrete Mathematics for Computing', credits: 4 },
      { code: 'BCA104', title: 'Business Communication & English', credits: 3 },
    ],
    2: [
      { code: 'BCA201', title: 'Data Structures using C++', credits: 4, hasLab: true },
      { code: 'BCA202', title: 'Operating Systems Concepts', credits: 4 },
      { code: 'BCA203', title: 'Relational Database Management Systems (SQL)', credits: 4, hasLab: true },
      { code: 'BCA204', title: 'Web Design with HTML, CSS and JavaScript', credits: 4, hasLab: true },
    ],
    3: [
      { code: 'BCA301', title: 'Object Oriented Programming with Java', credits: 4, hasLab: true },
      { code: 'BCA302', title: 'Computer Networks', credits: 4 },
      { code: 'BCA303', title: 'Software Engineering & Agile Methods', credits: 4 },
    ],
    4: [
      { code: 'BCA401', title: 'Python Programming and Data Analytics', credits: 4, hasLab: true },
      { code: 'BCA402', title: 'Full Stack Web Development (React & Node)', credits: 4, hasLab: true },
      { code: 'BCA403', title: 'Design and Analysis of Algorithms', credits: 4 },
    ],
    5: [
      { code: 'BCA501', title: 'Cloud Computing and DevOps', credits: 4, hasLab: true },
      { code: 'BCA502', title: 'Mobile Application Development', credits: 4, hasLab: true },
      { code: 'BCA503', title: 'Artificial Intelligence & Machine Learning', credits: 4 },
    ],
    6: [
      { code: 'BCA601', title: 'Cyber Security & Ethical Hacking', credits: 3 },
      { code: 'BCA602', title: 'Major Capstone Project & Viva', credits: 8 },
    ],
  },
  mca: {
    1: [
      { code: 'MCA101', title: 'Advanced Data Structures and Algorithms', credits: 4, hasLab: true },
      { code: 'MCA102', title: 'Mathematical Foundations of Computer Science', credits: 4 },
      { code: 'MCA103', title: 'Advanced Database Management Systems', credits: 4, hasLab: true },
      { code: 'MCA104', title: 'Operating Systems and Unix Internals', credits: 4, hasLab: true },
    ],
    2: [
      { code: 'MCA201', title: 'Enterprise Java and Microservices', credits: 4, hasLab: true },
      { code: 'MCA202', title: 'Computer Networks & Network Security', credits: 4 },
      { code: 'MCA203', title: 'Software Architecture and Design Patterns', credits: 4 },
      { code: 'MCA204', title: 'Machine Learning & Data Mining', credits: 4, hasLab: true },
    ],
    3: [
      { code: 'MCA301', title: 'Cloud Native Computing and Distributed Systems', credits: 4, hasLab: true },
      { code: 'MCA302', title: 'Full Stack Web and Mobile Engineering', credits: 4, hasLab: true },
      { code: 'MCA303', title: 'Deep Learning & Big Data Analytics', credits: 4 },
    ],
    4: [
      { code: 'MCA401', title: 'Industry Internship / Major Dissertation', credits: 12 },
    ],
  },
  'bsc-cs': {
    1: [
      { code: 'BSC101', title: 'Programming Fundamentals in Python', credits: 4, hasLab: true },
      { code: 'BSC102', title: 'Digital Electronics and Computer Systems', credits: 4, hasLab: true },
      { code: 'BSC103', title: 'Calculus and Linear Algebra', credits: 4 },
    ],
    2: [
      { code: 'BSC201', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
      { code: 'BSC202', title: 'Discrete Structures and Logic', credits: 4 },
      { code: 'BSC203', title: 'Object Oriented Programming (Java / C++)', credits: 4, hasLab: true },
    ],
    3: [
      { code: 'BSC301', title: 'Operating Systems', credits: 4, hasLab: true },
      { code: 'BSC302', title: 'Database Management Systems', credits: 4, hasLab: true },
      { code: 'BSC303', title: 'Computer Architecture', credits: 4 },
    ],
    4: [
      { code: 'BSC401', title: 'Design and Analysis of Algorithms', credits: 4 },
      { code: 'BSC402', title: 'Computer Networks', credits: 4, hasLab: true },
      { code: 'BSC403', title: 'Software Engineering', credits: 4 },
    ],
    5: [
      { code: 'BSC501', title: 'Artificial Intelligence & Machine Learning', credits: 4, hasLab: true },
      { code: 'BSC502', title: 'Theory of Computation', credits: 4 },
      { code: 'BSC503', title: 'Web Application Development', credits: 4, hasLab: true },
    ],
    6: [
      { code: 'BSC601', title: 'Information Security & Cryptography', credits: 4 },
      { code: 'BSC602', title: 'B.Sc Honours Project / Dissertation', credits: 6 },
    ],
  },
  'bsc-stem': {
    1: [
      { code: 'STM101', title: 'Real Analysis & Single Variable Calculus', credits: 4 },
      { code: 'STM102', title: 'Classical Mechanics and Relativity', credits: 4, hasLab: true },
      { code: 'STM103', title: 'Inorganic & General Chemistry I', credits: 4, hasLab: true },
    ],
    2: [
      { code: 'STM201', title: 'Linear Algebra and Differential Equations', credits: 4 },
      { code: 'STM202', title: 'Electricity, Magnetism and Optics', credits: 4, hasLab: true },
      { code: 'STM203', title: 'Organic Chemistry I (Reaction Mechanisms)', credits: 4, hasLab: true },
    ],
    3: [
      { code: 'STM301', title: 'Abstract Algebra (Groups & Rings)', credits: 4 },
      { code: 'STM302', title: 'Thermal Physics and Statistical Mechanics', credits: 4, hasLab: true },
      { code: 'STM303', title: 'Physical Chemistry (Thermodynamics & Kinetics)', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'STM401', title: 'Complex Analysis & Numerical Methods', credits: 4 },
      { code: 'STM402', title: 'Quantum Mechanics I', credits: 4 },
      { code: 'STM403', title: 'Spectroscopy and Analytical Chemistry', credits: 4, hasLab: true },
    ],
    5: [
      { code: 'STM501', title: 'Probability, Mathematical Statistics & Topology', credits: 4 },
      { code: 'STM502', title: 'Solid State and Nuclear Physics', credits: 4, hasLab: true },
    ],
    6: [
      { code: 'STM601', title: 'Computational Physics & Scientific Python', credits: 4, hasLab: true },
      { code: 'STM602', title: 'Undergraduate Science Research Thesis', credits: 6 },
    ],
  },

  // Business & Economics
  bba: {
    1: [
      { code: 'BBA101', title: 'Principles of Management and Organization', credits: 4 },
      { code: 'BBA102', title: 'Microeconomics for Business', credits: 4 },
      { code: 'BBA103', title: 'Financial Accounting', credits: 4 },
      { code: 'BBA104', title: 'Business Statistics and Quantitative Methods', credits: 4 },
    ],
    2: [
      { code: 'BBA201', title: 'Organizational Behavior', credits: 4 },
      { code: 'BBA202', title: 'Macroeconomics and Global Markets', credits: 4 },
      { code: 'BBA203', title: 'Principles of Marketing', credits: 4 },
      { code: 'BBA204', title: 'Cost and Management Accounting', credits: 4 },
    ],
    3: [
      { code: 'BBA301', title: 'Corporate Finance and Financial Management', credits: 4 },
      { code: 'BBA302', title: 'Human Resource Management', credits: 4 },
      { code: 'BBA303', title: 'Business Law and Corporate Governance', credits: 4 },
    ],
    4: [
      { code: 'BBA401', title: 'Operations and Supply Chain Management', credits: 4 },
      { code: 'BBA402', title: 'Business Research Methods & Analytics', credits: 4 },
      { code: 'BBA403', title: 'Digital Marketing and Consumer Behavior', credits: 4 },
    ],
    5: [
      { code: 'BBA501', title: 'Strategic Management', credits: 4 },
      { code: 'BBA502', title: 'Investment Analysis and Financial Markets', credits: 4 },
      { code: 'BBA503', title: 'Entrepreneurship and Venture Creation', credits: 4 },
    ],
    6: [
      { code: 'BBA601', title: 'International Business and Ethics', credits: 4 },
      { code: 'BBA602', title: 'Business Capstone Project & Internship', credits: 6 },
    ],
  },
  mba: {
    1: [
      { code: 'MBA101', title: 'Managerial Economics', credits: 4 },
      { code: 'MBA102', title: 'Financial Reporting & Statement Analysis', credits: 4 },
      { code: 'MBA103', title: 'Organizational Behavior & Leadership', credits: 4 },
      { code: 'MBA104', title: 'Marketing Management', credits: 4 },
      { code: 'MBA105', title: 'Quantitative Methods & Business Analytics', credits: 4 },
    ],
    2: [
      { code: 'MBA201', title: 'Corporate Finance and Valuation', credits: 4 },
      { code: 'MBA202', title: 'Operations and Supply Chain Strategy', credits: 4 },
      { code: 'MBA203', title: 'Human Resource Strategy', credits: 4 },
      { code: 'MBA204', title: 'Business Research & Decision Modeling', credits: 4 },
    ],
    3: [
      { code: 'MBA301', title: 'Strategic Management & Competitive Advantage', credits: 4 },
      { code: 'MBA302', title: 'Investment Banking, Derivatives & Portfolio Mgmt', credits: 4 },
      { code: 'MBA303', title: 'Product Management & Digital Strategy', credits: 4 },
    ],
    4: [
      { code: 'MBA401', title: 'Corporate Governance, Ethics & ESG', credits: 3 },
      { code: 'MBA402', title: 'MBA Capstone Dissertation / Consulting Project', credits: 8 },
    ],
  },
  bcom: {
    1: [
      { code: 'COM101', title: 'Financial Accounting I', credits: 4 },
      { code: 'COM102', title: 'Business Law (Contracts & Sale of Goods)', credits: 4 },
      { code: 'COM103', title: 'Microeconomics and Business Environment', credits: 4 },
    ],
    2: [
      { code: 'COM201', title: 'Corporate Accounting', credits: 4 },
      { code: 'COM202', title: 'Corporate Law (Companies Act)', credits: 4 },
      { code: 'COM203', title: 'Business Mathematics and Statistics', credits: 4 },
    ],
    3: [
      { code: 'COM301', title: 'Cost Accounting', credits: 4 },
      { code: 'COM302', title: 'Income Tax Law and Practice', credits: 4 },
      { code: 'COM303', title: 'Banking and Financial Institutions', credits: 4 },
    ],
    4: [
      { code: 'COM401', title: 'Management Accounting', credits: 4 },
      { code: 'COM402', title: 'Auditing and Assurance Standards', credits: 4 },
      { code: 'COM403', title: 'Goods & Services Tax (GST) / Indirect Tax', credits: 4 },
    ],
    5: [
      { code: 'COM501', title: 'Financial Management and Capital Markets', credits: 4 },
      { code: 'COM502', title: 'International Financial Reporting (IFRS)', credits: 4 },
    ],
    6: [
      { code: 'COM601', title: 'Security Analysis and Portfolio Management', credits: 4 },
      { code: 'COM602', title: 'Commerce Research Project', credits: 4 },
    ],
  },
  econ: {
    1: [
      { code: 'ECO101', title: 'Principles of Microeconomics', credits: 4 },
      { code: 'ECO102', title: 'Mathematical Methods for Economics I', credits: 4 },
      { code: 'ECO103', title: 'Principles of Macroeconomics', credits: 4 },
    ],
    2: [
      { code: 'ECO201', title: 'Statistical Methods for Economics', credits: 4 },
      { code: 'ECO202', title: 'Intermediate Microeconomics I (Consumer & Firm Theory)', credits: 4 },
      { code: 'ECO203', title: 'Intermediate Macroeconomics I', credits: 4 },
    ],
    3: [
      { code: 'ECO301', title: 'Introductory Econometrics', credits: 4, hasLab: true },
      { code: 'ECO302', title: 'Game Theory and Strategic Behavior', credits: 4 },
      { code: 'ECO303', title: 'Public Economics and Fiscal Policy', credits: 4 },
    ],
    4: [
      { code: 'ECO401', title: 'Development Economics', credits: 4 },
      { code: 'ECO402', title: 'International Trade and Finance', credits: 4 },
      { code: 'ECO403', title: 'Monetary Economics and Central Banking', credits: 4 },
    ],
    5: [
      { code: 'ECO501', title: 'Applied Econometrics (R / Stata / Python)', credits: 4, hasLab: true },
      { code: 'ECO502', title: 'Behavioral and Experimental Economics', credits: 4 },
    ],
    6: [
      { code: 'ECO601', title: 'Financial Economics', credits: 4 },
      { code: 'ECO602', title: 'Economics Honours Thesis', credits: 6 },
    ],
  },

  // Law, Medicine & Humanities
  law: {
    1: [
      { code: 'LAW101', title: 'Law of Contract I (General Principles)', credits: 4 },
      { code: 'LAW102', title: 'Law of Torts and Consumer Protection', credits: 4 },
      { code: 'LAW103', title: 'Constitutional Law I', credits: 4 },
      { code: 'LAW104', title: 'Legal Methods and Jurisprudence', credits: 4 },
    ],
    2: [
      { code: 'LAW201', title: 'Law of Contract II (Special Contracts)', credits: 4 },
      { code: 'LAW202', title: 'Constitutional Law II', credits: 4 },
      { code: 'LAW203', title: 'Criminal Law I (IPC / BNS)', credits: 4 },
    ],
    3: [
      { code: 'LAW301', title: 'Family Law I & II', credits: 4 },
      { code: 'LAW302', title: 'Property Law and Transfer of Property', credits: 4 },
      { code: 'LAW303', title: 'Administrative Law', credits: 4 },
    ],
    4: [
      { code: 'LAW401', title: 'Company Law and Corporate Governance', credits: 4 },
      { code: 'LAW402', title: 'Criminal Procedure Code (CrPC / BNSS)', credits: 4 },
      { code: 'LAW403', title: 'Civil Procedure Code (CPC) & Limitation', credits: 4 },
    ],
    5: [
      { code: 'LAW501', title: 'Law of Evidence (IEA / BSA)', credits: 4 },
      { code: 'LAW502', title: 'Public International Law', credits: 4 },
      { code: 'LAW503', title: 'Intellectual Property Rights (IPR)', credits: 4 },
    ],
    6: [
      { code: 'LAW601', title: 'Labour and Industrial Law', credits: 4 },
      { code: 'LAW602', title: 'Environmental Law and Policy', credits: 4 },
      { code: 'LAW603', title: 'Taxation Law', credits: 4 },
    ],
    7: [
      { code: 'LAW701', title: 'Arbitration, Mediation & ADR', credits: 4 },
      { code: 'LAW702', title: 'Cyber Law and Data Protection', credits: 4 },
    ],
    8: [
      { code: 'LAW801', title: 'Moot Court, Drafting, Pleading & Conveyancing', credits: 6 },
    ],
  },
  medicine: {
    1: [
      { code: 'MED101', title: 'Human Gross Anatomy & Embryology', credits: 6, hasLab: true },
      { code: 'MED102', title: 'Human Physiology I', credits: 5, hasLab: true },
      { code: 'MED103', title: 'Medical Biochemistry I', credits: 5, hasLab: true },
    ],
    2: [
      { code: 'MED201', title: 'Neuroanatomy and Histology', credits: 5, hasLab: true },
      { code: 'MED202', title: 'Systemic Physiology II', credits: 5, hasLab: true },
      { code: 'MED203', title: 'Clinical Biochemistry & Molecular Medicine', credits: 5, hasLab: true },
    ],
    3: [
      { code: 'MED301', title: 'General and Systemic Pathology', credits: 6, hasLab: true },
      { code: 'MED302', title: 'Medical Microbiology & Immunology', credits: 5, hasLab: true },
      { code: 'MED303', title: 'Pharmacology and Therapeutics I', credits: 5, hasLab: true },
    ],
    4: [
      { code: 'MED401', title: 'Clinical Pharmacology II', credits: 5 },
      { code: 'MED402', title: 'Forensic Medicine and Toxicology', credits: 4 },
      { code: 'MED403', title: 'Community Medicine and Epidemiology', credits: 5 },
    ],
    5: [
      { code: 'MED501', title: 'Ophthalmology', credits: 4 },
      { code: 'MED502', title: 'Otorhinolaryngology (ENT)', credits: 4 },
      { code: 'MED503', title: 'Internal Medicine I (Cardiology & Pulmonology)', credits: 6 },
    ],
    6: [
      { code: 'MED601', title: 'General Surgery I', credits: 6 },
      { code: 'MED602', title: 'Obstetrics and Gynecology I', credits: 6 },
      { code: 'MED603', title: 'Pediatrics and Neonatology', credits: 5 },
    ],
    7: [
      { code: 'MED701', title: 'Internal Medicine II & Emergency Medicine', credits: 6 },
      { code: 'MED702', title: 'Orthopedics, Dermatology & Psychiatry', credits: 5 },
    ],
    8: [
      { code: 'MED801', title: 'Clinical Clerkship, OSCE & Grand Rounds', credits: 10 },
    ],
  },
  nursing: {
    1: [
      { code: 'NUR101', title: 'Applied Anatomy and Physiology for Nursing', credits: 5, hasLab: true },
      { code: 'NUR102', title: 'Nursing Foundations I', credits: 5, hasLab: true },
      { code: 'NUR103', title: 'Applied Psychology and Sociology', credits: 4 },
    ],
    2: [
      { code: 'NUR201', title: 'Applied Biochemistry and Nutrition', credits: 4 },
      { code: 'NUR202', title: 'Nursing Foundations II & Clinical Skills', credits: 5, hasLab: true },
      { code: 'NUR203', title: 'Health Assessment & Nursing Informatics', credits: 4 },
    ],
    3: [
      { code: 'NUR301', title: 'Adult Health (Medical-Surgical) Nursing I', credits: 6, hasLab: true },
      { code: 'NUR302', title: 'Pharmacology, Pathology and Genetics', credits: 5 },
      { code: 'NUR303', title: 'Applied Microbiology and Infection Control', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'NUR401', title: 'Adult Health Nursing II (Critical Care)', credits: 6, hasLab: true },
      { code: 'NUR402', title: 'Professionalism, Ethics and Bioethics', credits: 3 },
    ],
    5: [
      { code: 'NUR501', title: 'Child Health (Pediatric) Nursing', credits: 5, hasLab: true },
      { code: 'NUR502', title: 'Mental Health and Psychiatric Nursing', credits: 5, hasLab: true },
      { code: 'NUR503', title: 'Community Health Nursing I', credits: 5 },
    ],
    6: [
      { code: 'NUR601', title: 'Midwifery and Obstetrical Nursing', credits: 6, hasLab: true },
      { code: 'NUR602', title: 'Nursing Management and Leadership', credits: 4 },
    ],
    7: [
      { code: 'NUR701', title: 'Nursing Research and Evidence-Based Practice', credits: 4 },
      { code: 'NUR702', title: 'Community Health Nursing II', credits: 5 },
    ],
    8: [{ code: 'NUR801', title: 'Clinical Internship and Practicum', credits: 10 }],
  },
  pharmacy: {
    1: [
      { code: 'PHM101', title: 'Human Anatomy and Physiology I', credits: 4, hasLab: true },
      { code: 'PHM102', title: 'Pharmaceutical Analysis I', credits: 4, hasLab: true },
      { code: 'PHM103', title: 'Pharmaceutics I (Dosage Forms)', credits: 4, hasLab: true },
      { code: 'PHM104', title: 'Pharmaceutical Inorganic Chemistry', credits: 4, hasLab: true },
    ],
    2: [
      { code: 'PHM201', title: 'Pharmaceutical Organic Chemistry I', credits: 4, hasLab: true },
      { code: 'PHM202', title: 'Biochemistry and Pathophysiology', credits: 4, hasLab: true },
    ],
    3: [
      { code: 'PHM301', title: 'Physical Pharmaceutics I', credits: 4, hasLab: true },
      { code: 'PHM302', title: 'Pharmaceutical Microbiology', credits: 4, hasLab: true },
      { code: 'PHM303', title: 'Pharmaceutical Engineering', credits: 4 },
    ],
    4: [
      { code: 'PHM401', title: 'Medicinal Chemistry I', credits: 4, hasLab: true },
      { code: 'PHM402', title: 'Pharmacology I', credits: 4, hasLab: true },
      { code: 'PHM403', title: 'Pharmacognosy and Phytochemistry I', credits: 4, hasLab: true },
    ],
    5: [
      { code: 'PHM501', title: 'Industrial Pharmacy I', credits: 4, hasLab: true },
      { code: 'PHM502', title: 'Pharmacology II', credits: 4, hasLab: true },
      { code: 'PHM503', title: 'Pharmaceutical Jurisprudence', credits: 4 },
    ],
    6: [
      { code: 'PHM601', title: 'Medicinal Chemistry III & Drug Design', credits: 4, hasLab: true },
      { code: 'PHM602', title: 'Biopharmaceutics and Pharmacokinetics', credits: 4 },
      { code: 'PHM603', title: 'Quality Assurance and GMP', credits: 4 },
    ],
    7: [
      { code: 'PHM701', title: 'Instrumental Methods of Analysis', credits: 4, hasLab: true },
      { code: 'PHM702', title: 'Novel Drug Delivery Systems (NDDS)', credits: 4 },
    ],
    8: [{ code: 'PHM801', title: 'Biostatistics, Research & Practice Project', credits: 8 }],
  },
  psychology: {
    1: [
      { code: 'PSY101', title: 'Introduction to General Psychology', credits: 4 },
      { code: 'PSY102', title: 'Biopsychology and Neuroscience Foundations', credits: 4 },
      { code: 'PSY103', title: 'Statistical Methods for Behavioral Sciences', credits: 4 },
    ],
    2: [
      { code: 'PSY201', title: 'Developmental Psychology (Lifespan)', credits: 4 },
      { code: 'PSY202', title: 'Social Psychology', credits: 4 },
      { code: 'PSY203', title: 'Research Methodology & Experimental Design', credits: 4, hasLab: true },
    ],
    3: [
      { code: 'PSY301', title: 'Cognitive Psychology (Memory & Perception)', credits: 4, hasLab: true },
      { code: 'PSY302', title: 'Psychological Testing and Psychometrics', credits: 4, hasLab: true },
    ],
    4: [
      { code: 'PSY401', title: 'Abnormal Psychology and Psychopathology', credits: 4 },
      { code: 'PSY402', title: 'Personality Theories', credits: 4 },
    ],
    5: [
      { code: 'PSY501', title: 'Clinical Psychology and Psychotherapy', credits: 4 },
      { code: 'PSY502', title: 'Industrial and Organizational Psychology', credits: 4 },
    ],
    6: [
      { code: 'PSY601', title: 'Counseling Psychology and Ethics', credits: 4 },
      { code: 'PSY602', title: 'Psychology Research Dissertation', credits: 6 },
    ],
  },
  arts: {
    1: [
      { code: 'ART101', title: 'Academic Writing & Critical Thinking', credits: 4 },
      { code: 'ART102', title: 'World History and Civilizations', credits: 4 },
      { code: 'ART103', title: 'Introduction to Philosophy and Ethics', credits: 4 },
    ],
    2: [
      { code: 'ART201', title: 'English Literature and Literary Criticism', credits: 4 },
      { code: 'ART202', title: 'Political Theory and Governance', credits: 4 },
      { code: 'ART203', title: 'Introduction to Sociology', credits: 4 },
    ],
    3: [
      { code: 'ART301', title: 'Modern History and International Relations', credits: 4 },
      { code: 'ART302', title: 'Media Studies, Journalism & Communication', credits: 4 },
    ],
    4: [
      { code: 'ART401', title: 'Cultural Studies and Anthropology', credits: 4 },
      { code: 'ART402', title: 'Qualitative Research Methods', credits: 4 },
    ],
    5: [
      { code: 'ART501', title: 'Public Policy and Social Justice', credits: 4 },
      { code: 'ART502', title: 'Digital Humanities and Visual Culture', credits: 4 },
    ],
    6: [
      { code: 'ART601', title: 'Senior Humanities Seminar & Thesis', credits: 6 },
    ],
  },
};

// ---------------------------------------------------------------------------
// Authentic University-Specific Course Code Overrides (SRMIST, VIT, Anna, JNTUH, VTU, UofT, ASU, NUS)
// ---------------------------------------------------------------------------
const UNIVERSITY_SUBJECT_OVERRIDES: Record<string, Record<string, SemesterSubjectsMap>> = {
  srmist: {
    cse: {
      1: [
        { code: '21MAB101T', title: 'Calculus and Linear Algebra', credits: 4 },
        { code: '21PYB102J', title: 'Semiconductor Physics and Computational Methods', credits: 5, hasLab: true },
        { code: '21CSS101J', title: 'Programming for Problem Solving', credits: 4, hasLab: true },
        { code: '21EES101T', title: 'Electrical and Electronics Engineering', credits: 4 },
        { code: '21LEH101T', title: 'Communicative English', credits: 3 },
      ],
      2: [
        { code: '21MAB102T', title: 'Advanced Calculus and Complex Analysis', credits: 4 },
        { code: '21CYB101J', title: 'Chemistry', credits: 5, hasLab: true },
        { code: '21CSC101T', title: 'Object Oriented Design and Programming', credits: 3 },
        { code: '21MES102L', title: 'Engineering Graphics and Design', credits: 2, hasLab: true },
      ],
      3: [
        { code: '21MAB201T', title: 'Transforms and Boundary Value Problems', credits: 4 },
        { code: '21CSC201J', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
        { code: '21CSC202J', title: 'Operating Systems', credits: 4, hasLab: true },
        { code: '21CSC203P', title: 'Advanced Programming Practice', credits: 4, hasLab: true },
        { code: '21CSS201T', title: 'Computer Organization and Architecture', credits: 4 },
      ],
      4: [
        { code: '21MAB204T', title: 'Probability and Queueing Theory', credits: 4 },
        { code: '21CSC204J', title: 'Design and Analysis of Algorithms', credits: 4, hasLab: true },
        { code: '21CSC205P', title: 'Database Management Systems', credits: 4, hasLab: true },
        { code: '21CSC206T', title: 'Artificial Intelligence', credits: 3 },
        { code: '21CSC207J', title: 'Software Engineering and Project Management', credits: 3 },
      ],
      5: [
        { code: '21MAB302T', title: 'Discrete Mathematics', credits: 4 },
        { code: '21CSC301T', title: 'Formal Language and Automata', credits: 3 },
        { code: '21CSC302J', title: 'Computer Networks', credits: 4, hasLab: true },
        { code: '21CSC305P', title: 'Machine Learning', credits: 3, hasLab: true },
        { code: '21CSE354T', title: 'Full Stack Web Development', credits: 3 },
      ],
      6: [
        { code: '21CSC303J', title: 'Software Engineering and Project Management', credits: 3 },
        { code: '21CSC304J', title: 'Compiler Design', credits: 4, hasLab: true },
        { code: '21CSC306P', title: 'Data Science', credits: 3, hasLab: true },
        { code: '21CSE320T', title: 'Cloud Computing and Security', credits: 3 },
      ],
    },
    'cse-aiml': {
      3: [
        { code: '21CSC201J', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
        { code: '21CSC202J', title: 'Operating Systems', credits: 4, hasLab: true },
        { code: '21AIC201T', title: 'Foundations of Artificial Intelligence', credits: 3 },
        { code: '21CSS201T', title: 'Computer Organization and Architecture', credits: 4 },
      ],
      4: [
        { code: '21CSC204J', title: 'Design and Analysis of Algorithms', credits: 4, hasLab: true },
        { code: '21CSC205P', title: 'Database Management Systems', credits: 4, hasLab: true },
        { code: '21AIC202J', title: 'Machine Learning Techniques', credits: 4, hasLab: true },
        { code: '21MAB204T', title: 'Probability and Queueing Theory', credits: 4 },
      ],
    },
  },
  vit: {
    cse: {
      3: [
        { code: 'BCSE202L', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
        { code: 'BCSE203E', title: 'Web Programming', credits: 3, hasLab: true },
        { code: 'BCSE204L', title: 'Design and Analysis of Algorithms', credits: 4, hasLab: true },
        { code: 'BCSE205L', title: 'Computer Architecture and Organization', credits: 3 },
      ],
      4: [
        { code: 'BCSE301L', title: 'Software Engineering', credits: 3 },
        { code: 'BCSE302L', title: 'Database Systems', credits: 4, hasLab: true },
        { code: 'BCSE303L', title: 'Operating Systems', credits: 4, hasLab: true },
        { code: 'BCSE304L', title: 'Theory of Computation', credits: 3 },
      ],
      5: [
        { code: 'BCSE308L', title: 'Computer Networks', credits: 4, hasLab: true },
        { code: 'BCSE309L', title: 'Cryptography and Network Security', credits: 3 },
        { code: 'BCSE306L', title: 'Artificial Intelligence', credits: 3 },
        { code: 'BCSE307L', title: 'Compiler Design', credits: 4, hasLab: true },
      ],
    },
  },
  'anna-university': {
    cse: {
      3: [
        { code: 'MA3354', title: 'Discrete Mathematics', credits: 4 },
        { code: 'CS3351', title: 'Digital Principles and Computer Organization', credits: 4, hasLab: true },
        { code: 'CS3352', title: 'Foundations of Data Science', credits: 3 },
        { code: 'CS3301', title: 'Data Structures', credits: 4, hasLab: true },
        { code: 'CS3391', title: 'Object Oriented Programming', credits: 3, hasLab: true },
      ],
      4: [
        { code: 'CS3452', title: 'Theory of Computation', credits: 3 },
        { code: 'CS3491', title: 'Artificial Intelligence and Machine Learning', credits: 4, hasLab: true },
        { code: 'CS3492', title: 'Database Management Systems', credits: 4, hasLab: true },
        { code: 'CS3401', title: 'Algorithms', credits: 4, hasLab: true },
        { code: 'CS3451', title: 'Introduction to Operating Systems', credits: 3, hasLab: true },
      ],
      5: [
        { code: 'CS3591', title: 'Computer Networks', credits: 4, hasLab: true },
        { code: 'CS3501', title: 'Compiler Design', credits: 4, hasLab: true },
        { code: 'CB3491', title: 'Cryptography and Cyber Security', credits: 3 },
        { code: 'CS3551', title: 'Distributed Computing', credits: 3 },
      ],
    },
  },
  jntuh: {
    cse: {
      3: [
        { code: 'CS301PC', title: 'Digital Electronics', credits: 3 },
        { code: 'CS302PC', title: 'Data Structures', credits: 4, hasLab: true },
        { code: 'CS303PC', title: 'Computer Oriented Statistical Methods', credits: 4 },
        { code: 'CS304PC', title: 'Computer Organization and Architecture', credits: 3 },
        { code: 'CS305PC', title: 'Object Oriented Programming through Java', credits: 3, hasLab: true },
      ],
      4: [
        { code: 'CS401PC', title: 'Discrete Mathematics', credits: 3 },
        { code: 'CS402PC', title: 'Operating Systems', credits: 4, hasLab: true },
        { code: 'CS403PC', title: 'Database Management Systems', credits: 4, hasLab: true },
        { code: 'CS404PC', title: 'Software Engineering', credits: 3 },
      ],
      5: [
        { code: 'CS501PC', title: 'Design and Analysis of Algorithms', credits: 4 },
        { code: 'CS502PC', title: 'Computer Networks', credits: 4, hasLab: true },
        { code: 'CS503PC', title: 'DevOps and Cloud Computing', credits: 3, hasLab: true },
      ],
    },
  },
  vtu: {
    cse: {
      3: [
        { code: 'BCS301', title: 'Mathematics for Computer Science', credits: 4 },
        { code: 'BCS302', title: 'Digital Design and Computer Organization', credits: 4, hasLab: true },
        { code: 'BCS303', title: 'Operating Systems', credits: 4, hasLab: true },
        { code: 'BCS304', title: 'Data Structures and Applications', credits: 4, hasLab: true },
      ],
      4: [
        { code: 'BCS401', title: 'Analysis and Design of Algorithms', credits: 4, hasLab: true },
        { code: 'BCS402', title: 'Microcontrollers', credits: 4, hasLab: true },
        { code: 'BCS403', title: 'Database Management Systems', credits: 4, hasLab: true },
        { code: 'BCS405A', title: 'Discrete Mathematical Structures', credits: 3 },
      ],
    },
  },
  uoft: {
    cse: {
      1: [
        { code: 'CSC108H1', title: 'Introduction to Computer Programming', credits: 4, hasLab: true },
        { code: 'CSC148H1', title: 'Introduction to Computer Science', credits: 4, hasLab: true },
        { code: 'MAT137Y1', title: 'Calculus with Proofs', credits: 4 },
        { code: 'MAT223H1', title: 'Linear Algebra I', credits: 3 },
      ],
      3: [
        { code: 'CSC207H1', title: 'Software Design', credits: 4, hasLab: true },
        { code: 'CSC236H1', title: 'Introduction to the Theory of Computation', credits: 4 },
        { code: 'CSC258H1', title: 'Computer Organization', credits: 4, hasLab: true },
        { code: 'CSC263H1', title: 'Data Structures and Analysis', credits: 4 },
      ],
      5: [
        { code: 'CSC311H1', title: 'Introduction to Machine Learning', credits: 4, hasLab: true },
        { code: 'CSC369H1', title: 'Operating Systems', credits: 4, hasLab: true },
        { code: 'CSC343H1', title: 'Introduction to Databases', credits: 4 },
        { code: 'CSC373H1', title: 'Algorithm Design, Analysis & Complexity', credits: 4 },
      ],
    },
  },
  asu: {
    cse: {
      1: [
        { code: 'CSE110', title: 'Principles of Programming (Java)', credits: 3, hasLab: true },
        { code: 'CSE205', title: 'Object-Oriented Programming and Data Structures', credits: 3, hasLab: true },
        { code: 'MAT265', title: 'Calculus for Engineers I', credits: 3 },
      ],
      3: [
        { code: 'CSE230', title: 'Computer Organization and Assembly Language', credits: 3 },
        { code: 'CSE240', title: 'Introduction to Programming Languages', credits: 3 },
        { code: 'CSE310', title: 'Data Structures and Algorithms', credits: 3, hasLab: true },
      ],
      5: [
        { code: 'CSE330', title: 'Operating Systems', credits: 3 },
        { code: 'CSE340', title: 'Principles of Programming Languages', credits: 3 },
        { code: 'CSE355', title: 'Introduction to Theoretical Computer Science', credits: 3 },
        { code: 'CSE412', title: 'Database Management', credits: 3 },
      ],
    },
  },
  nus: {
    cse: {
      1: [
        { code: 'CS1101S', title: 'Programming Methodology', credits: 4, hasLab: true },
        { code: 'CS1231S', title: 'Discrete Structures', credits: 4 },
        { code: 'MA1521', title: 'Calculus for Computing', credits: 4 },
      ],
      3: [
        { code: 'CS2030S', title: 'Programming Methodology II', credits: 4, hasLab: true },
        { code: 'CS2040S', title: 'Data Structures and Algorithms', credits: 4, hasLab: true },
        { code: 'CS2100', title: 'Computer Organisation', credits: 4, hasLab: true },
      ],
      5: [
        { code: 'CS2102', title: 'Database Systems', credits: 4 },
        { code: 'CS2105', title: 'Introduction to Computer Networks', credits: 4 },
        { code: 'CS2106', title: 'Introduction to Operating Systems', credits: 4, hasLab: true },
        { code: 'CS3230', title: 'Design and Analysis of Algorithms', credits: 4 },
      ],
    },
  },
};

// ---------------------------------------------------------------------------
// Catalog Query Helpers
// ---------------------------------------------------------------------------
export function getUniversitiesByRegion(region: 'all' | AcademicRegion): UniversityCatalogItem[] {
  if (region === 'all') return UNIVERSITY_CATALOG;
  return UNIVERSITY_CATALOG.filter(u => u.region === region);
}

export function getDepartmentsForUniversity(universityId: string): DepartmentCatalogItem[] {
  const uni = UNIVERSITY_CATALOG.find(u => u.id === universityId);
  if (!uni) return DEPARTMENT_CATALOG;
  return DEPARTMENT_CATALOG.filter(dept => uni.departmentIds.includes(dept.id));
}

export function getSemestersForDepartment(departmentId: string): string[] {
  const dept = DEPARTMENT_CATALOG.find(d => d.id === departmentId);
  const count = dept?.semesters ?? 8;
  return Array.from({ length: count }, (_, idx) => `Semester ${idx + 1}`);
}

export function getSubjectsForSelection(
  universityId: string,
  departmentId: string,
  semesterNumber: number,
  extraCourses: SubjectCatalogItem[] = [],
): SubjectCatalogItem[] {
  const uniOverrides = UNIVERSITY_SUBJECT_OVERRIDES[universityId]?.[departmentId]?.[semesterNumber];
  const standardList =
    STANDARD_DEPARTMENT_SUBJECTS[departmentId]?.[semesterNumber] ||
    STANDARD_DEPARTMENT_SUBJECTS.cse[semesterNumber] ||
    [];

  const base = uniOverrides && uniOverrides.length > 0 ? uniOverrides : standardList;
  const matchingExtras = extraCourses.filter(c => !c.semester || c.semester === semesterNumber);

  if (matchingExtras.length === 0) return base;

  const seenCodes = new Set(base.map(s => `${s.code.toLowerCase()}::${s.title.toLowerCase()}`));
  const merged = [...base];
  for (const item of matchingExtras) {
    const key = `${item.code.toLowerCase()}::${item.title.toLowerCase()}`;
    if (!seenCodes.has(key)) {
      seenCodes.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export function buildCuratedReferenceLinks(
  university: string,
  department: string,
  semester: string,
  subject: string,
): CuratedResourceLink[] {
  const cleanSubject = subject.trim();
  const cleanUni = university.trim();
  const encodedQuery = encodeURIComponent(`${cleanUni} ${cleanSubject}`);
  const encodedSubjectOnly = encodeURIComponent(cleanSubject);

  return [
    {
      id: 'curated-nptel',
      title: `NPTEL / SWAYAM Lectures — ${cleanSubject}`,
      description: `IIT/IISc faculty video lectures, verified transcripts, and downloadable lecture notes for ${cleanSubject}.`,
      url: `https://nptel.ac.in/courses?search=${encodedSubjectOnly}`,
      category: 'lecture_notes',
      provider: 'NPTEL / IIT',
    },
    {
      id: 'curated-mit-ocw',
      title: `MIT OpenCourseWare — ${cleanSubject}`,
      description: `Open lecture slides, problem sets, exams, and reading lists matching ${cleanSubject}.`,
      url: `https://ocw.mit.edu/search/?q=${encodedSubjectOnly}`,
      category: 'syllabus_assignments',
      provider: 'MIT OCW',
    },
    {
      id: 'curated-pyqs-search',
      title: `${cleanUni} Previous Year Question Papers — ${cleanSubject}`,
      description: `Search university question paper archives and solved model exams for ${cleanSubject} (${semester}, ${department}).`,
      url: `https://www.google.com/search?q=${encodeURIComponent(`${cleanUni} ${cleanSubject} previous year question papers pdf`)}`,
      category: 'practice_pyqs',
      provider: 'University PYQ Index',
    },
    {
      id: 'curated-github-labs',
      title: `GitHub Lab Manuals & Solved Code — ${cleanSubject}`,
      description: `Open-source student repositories containing lab records, viva questions, and study summaries.`,
      url: `https://github.com/search?q=${encodedQuery}&type=repositories`,
      category: 'lab_manuals',
      provider: 'GitHub Student Repos',
    },
  ];
}

// ---------------------------------------------------------------------------
// Instant Course Index for Studocu Hero Search Bar
// ---------------------------------------------------------------------------
let cachedGlobalCourseIndex: CourseSearchEntry[] | null = null;

export function getGlobalCourseSearchIndex(): CourseSearchEntry[] {
  if (cachedGlobalCourseIndex) return cachedGlobalCourseIndex;

  const entries: CourseSearchEntry[] = [];
  const featuredUniIds = ['srmist', 'vit', 'anna-university', 'jntuh', 'vtu', 'uoft', 'asu', 'nus', 'iit-madras', 'ucl', 'tudelft', 'unimelb'];

  for (const uniId of featuredUniIds) {
    const uni = UNIVERSITY_CATALOG.find(u => u.id === uniId);
    if (!uni) continue;
    const deptsToIndex = uni.departmentIds.slice(0, 10);
    for (const deptId of deptsToIndex) {
      const dept = DEPARTMENT_CATALOG.find(d => d.id === deptId);
      if (!dept) continue;
      for (let sem = 1; sem <= Math.min(dept.semesters, 6); sem++) {
        const subjects = getSubjectsForSelection(uni.id, dept.id, sem);
        for (const sub of subjects) {
          entries.push({
            universityId: uni.id,
            universityName: uni.name,
            universityShortName: uni.shortName,
            departmentId: dept.id,
            departmentName: dept.name,
            departmentShortName: dept.shortName,
            semesterNumber: sem,
            semesterLabel: `Semester ${sem}`,
            code: sub.code,
            title: sub.title,
            searchText: `${sub.code} ${sub.title} ${uni.name} ${uni.shortName} ${dept.name} ${dept.shortName} semester ${sem}`.toLowerCase(),
          });
        }
      }
    }
  }

  cachedGlobalCourseIndex = entries;
  return entries;
}

// ---------------------------------------------------------------------------
// Dynamic AI Course Auto-Complete (fetches semester-wise courses via /api/chat)
// ---------------------------------------------------------------------------
export async function fetchDynamicCoursesWithAI(
  universityName: string,
  departmentName: string,
): Promise<SubjectCatalogItem[]> {
  const prompt = [
    `Return a clean JSON array ONLY (no markdown prose outside JSON) of 16 to 24 authentic university courses across Semesters 1 to 8 for:`,
    `University: ${universityName}`,
    `Department / Program: ${departmentName}`,
    `Each item in the JSON array MUST have exactly these keys:`,
    `{"semester": 1, "code": "COURSE_CODE", "title": "Full Course Title", "credits": 4, "hasLab": false}`,
    `Use authentic course codes from ${universityName} if known, or standard institutional course codes. Output valid JSON array only.`,
  ].join('\n');

  const response = await fetch(`${getApiBaseUrl()}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      model: 'auto',
      stream: false,
      webSearch: true,
      forceWebSearch: false,
      systemInstruction:
        'You are an academic curriculum database API. Respond strictly with a valid JSON array of course objects and nothing else.',
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(errText || `Failed to load courses (${response.status})`);
  }

  const data = await response.json();
  const rawText: string = String(data?.text || data?.response || '').trim();

  // Extract JSON array safely even if wrapped in ```json fences
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText;
  const startIdx = candidate.indexOf('[');
  const endIdx = candidate.lastIndexOf(']');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    throw new Error('Could not parse structured course list from AI response.');
  }

  const parsed = JSON.parse(candidate.slice(startIdx, endIdx + 1));
  if (!Array.isArray(parsed)) {
    throw new Error('AI response did not contain a valid course array.');
  }

  const cleaned: SubjectCatalogItem[] = [];
  const seen = new Set<string>();
  for (const row of parsed) {
    if (!row || typeof row !== 'object') continue;
    const code = String(row.code || '').trim().slice(0, 32);
    const title = String(row.title || '').trim().slice(0, 140);
    const semNum = Number(row.semester);
    if (!title || title.length < 2) continue;
    const semester = Number.isFinite(semNum) && semNum >= 1 && semNum <= 10 ? Math.round(semNum) : 1;
    const dedupeKey = `${semester}::${code.toLowerCase()}::${title.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    cleaned.push({
      code: code || `CRS${semester}0${cleaned.length + 1}`,
      title,
      semester,
      credits: Number.isFinite(Number(row.credits)) ? Math.max(1, Math.min(12, Math.round(Number(row.credits)))) : 3,
      hasLab: Boolean(row.hasLab),
      isAiGenerated: true,
    });
  }

  return cleaned.slice(0, 60);
}
