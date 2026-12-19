/** current = Current Hiring, upcoming = Upcoming Hiring */
export type JobStatus = 'draft' | 'current' | 'upcoming' | 'closed';
export type HiringStatus = 'current' | 'upcoming';
export type GenderCriteria = 'any' | 'male' | 'female';
export type EmploymentType = 'full_time' | 'contract' | 'part_time';
export type ApplicationStatus = 'pending' | 'under_review' | 'shortlisted' | 'selected' | 'rejected';
export type EmployerEnquiryStatus = 'new' | 'in_progress' | 'closed';
export type ContactStatus = 'new' | 'read' | 'replied' | 'archived';
export type GalleryCategory = 'recruitment' | 'workforce' | 'events' | 'office';
export type AdminRole = 'super_admin' | 'admin' | 'editor';

export interface EligibilityCriterion {
  label: string;
  value: string;
}

export interface Job {
  id: number;
  slug: string;
  title: string;
  employerName: string | null;
  country: string;
  city: string | null;
  industry: string;
  category: string | null;
  employmentType: EmploymentType;
  experience: string;
  experienceMin: number | null;
  qualification: string | null;
  skills: string | null;
  ageCriteria: string | null;
  genderCriteria: GenderCriteria | null;
  languages: string | null;
  documents: string | null;
  passportRequired: boolean;
  salary: string | null;
  currency: string | null;
  vacancies: number | null;
  description: string;
  requirements: string;
  benefits: string | null;
  accommodation: string | null;
  food: string | null;
  workingHours: string | null;
  contractDuration: string | null;
  /** Effective status on the website (an auto-open upcoming job becomes current on its hiring date). */
  hiringStatus: JobStatus;
  isFeatured: boolean;
  applicationDeadline: string | null;
  jobStartDate: string | null;
  jobEndDate: string | null;
  expectedHiringDate: string | null;
  imageUrl: string | null;
  instructions: string | null;
  publishedAt: string | null;
  eligibility?: EligibilityCriterion[];
  // admin-only
  status?: JobStatus;
  isActive?: boolean;
  autoOpen?: boolean;
  applicationsCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface HiringLists {
  current: Job[];
  upcoming: Job[];
}

export interface JobFilters {
  countries: string[];
  categories: string[];
  industries: string[];
}

export interface Candidate {
  id: number;
  fullName: string;
  mobile: string;
  whatsapp: string | null;
  email: string;
  dateOfBirth: string | null;
  gender: 'male' | 'female' | 'other' | null;
  qualification: string;
  experienceYears: number;
  currentLocation: string | null;
  currentCountry: string | null;
  preferredCountry: string;
  preferredCategory: string;
  passportAvailable: boolean | null;
  hasCv: boolean;
  cvOriginalName: string | null;
  cvSize: number | null;
  hasPassport: boolean;
  passportOriginalName: string | null;
}

export interface Application {
  id: number;
  source: 'job_application' | 'registration';
  status: ApplicationStatus;
  coverNote: string | null;
  adminNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  job: { id: number; title: string; country: string; slug: string } | null;
  candidate: Candidate;
}

export interface EmployerEnquiry {
  id: number;
  status: EmployerEnquiryStatus;
  manpowerRequirements: string;
  employeesRequired: number;
  message: string | null;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  employer: {
    id: number;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    country: string;
    industry: string;
  };
}

export interface ContactEnquiry {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: number;
  title: string;
  caption: string | null;
  category: GalleryCategory;
  imageUrl: string;
  thumbUrl: string;
  width: number | null;
  height: number | null;
  sortOrder?: number;
  isPublished?: boolean;
  createdAt?: string;
}

export interface Testimonial {
  name: string;
  role?: string;
  quote: string;
}

/** Public settings returned by GET /settings/public. */
export interface SiteSettings {
  company_name: string;
  contact_person: string;
  email: string;
  phone_primary: string;
  phone_alternate: string;
  whatsapp_number: string;
  whatsapp_number_alt: string;
  whatsapp_number_alt2: string;
  address: string;
  business_type: string;
  mea_rc_number: string;
  mea_rc_authority: string;
  mea_rc_issued_on: string;
  mea_rc_valid_until: string;
  mea_rc_document_url: string;
  registration_number: string;
  registration_authority: string;
  registered_owner: string;
  office_hours: string;
  map_query: string;
  facebook_url: string;
  instagram_url: string;
  linkedin_url: string;
  youtube_url: string;
  hero_title: string;
  hero_subtitle: string;
  hero_video_url: string;
  about_summary: string;
  about_body: string;
  vision: string;
  mission: string;
  objectives: string[];
  management_intro: string;
  testimonials: Testimonial[];
  meta_description: string;
}

export interface Admin {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
  lastLoginAt: string | null;
}

export interface DashboardSummary {
  totals: {
    totalJobs: number;
    activeJobs: number;
    currentHiring: number;
    upcomingHiring: number;
    closedJobs: number;
    draftJobs: number;
    totalApplications: number;
    newApplications: number;
    applicationsLast7Days: number;
    employerEnquiries: number;
    newEmployerEnquiries: number;
    contactMessages: number;
    newContactMessages: number;
  };
  applicationTrend: { date: string; count: number }[];
  recentApplications: Application[];
  recentJobs: Job[];
  recentEnquiries: EmployerEnquiry[];
  recentActivity: { id: number; action: string; entityType: string; entityId: number | null; adminName: string | null; createdAt: string }[];
}

export type SettingsGroups = Record<string, Record<string, { value: unknown; type: 'string' | 'text' | 'json' | 'boolean'; updatedAt: string }>>;
