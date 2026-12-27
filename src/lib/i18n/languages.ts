import type { SectionKey } from "@/lib/schemas/resume";

export type SupportedResumeLanguage =
  | "en"
  | "ml"
  | "ta"
  | "hi"
  | "fr"
  | "de"
  | "es"
  | "ar";

export interface ResumeLanguagePack {
  code: SupportedResumeLanguage;
  label: string;
  nativeLabel: string;
  dir: "ltr" | "rtl";
  locale: string;
  sections: Record<SectionKey, string>;
}

export const RESUME_LANGUAGES: ResumeLanguagePack[] = [
  {
    code: "en",
    label: "English",
    nativeLabel: "English",
    dir: "ltr",
    locale: "en-US",
    sections: {
      summary: "Summary / Objective",
      education: "Education",
      skills: "Skills",
      experience: "Work Experience",
      internships: "Internships",
      projects: "Projects",
      certifications: "Certifications",
      achievements: "Achievements & Awards",
      workshops: "Workshops & Hackathons",
      publications: "Publications",
      volunteering: "Volunteering",
      languages: "Spoken Languages",
      other: "Additional Details",
    },
  },
  {
    code: "ml",
    label: "Malayalam",
    nativeLabel: "മലയാളം",
    dir: "ltr",
    locale: "ml-IN",
    sections: {
      summary: "സംഗ്രഹം / ലക്ഷ്യം",
      education: "വിദ്യാഭ്യാസം",
      skills: "കഴിവുകൾ",
      experience: "തൊഴിൽ പരിചയം",
      internships: "ഇന്റേൺഷിപ്പുകൾ",
      projects: "പ്രോജക്ടുകൾ",
      certifications: "സർട്ടിഫിക്കേഷനുകൾ",
      achievements: "നേട്ടങ്ങളും അവാർഡുകളും",
      workshops: "വർക്ക്‌ഷോപ്പുകളും ഹാക്കത്തോണുകളും",
      publications: "പ്രസിദ്ധീകരണങ്ങൾ",
      volunteering: "സന്നദ്ധസേവനം",
      languages: "ഭാഷകൾ",
      other: "അധിക വിവരങ്ങൾ",
    },
  },
  {
    code: "ta",
    label: "Tamil",
    nativeLabel: "தமிழ்",
    dir: "ltr",
    locale: "ta-IN",
    sections: {
      summary: "சுருக்கம் / நோக்கம்",
      education: "கல்வி",
      skills: "திறன்கள்",
      experience: "பணி அனுபவம்",
      internships: "பயிற்சி அனுபவம்",
      projects: "திட்டங்கள்",
      certifications: "சான்றிதழ்கள்",
      achievements: "சாதனைகள் மற்றும் விருதுகள்",
      workshops: "பட்டறைகள் மற்றும் ஹேக்கத்தான்கள்",
      publications: "வெளியீடுகள்",
      volunteering: "தன்னார்வ சேவை",
      languages: "மொழிகள்",
      other: "கூடுதல் விவரங்கள்",
    },
  },
  {
    code: "hi",
    label: "Hindi",
    nativeLabel: "हिन्दी",
    dir: "ltr",
    locale: "hi-IN",
    sections: {
      summary: "सारांश / उद्देश्य",
      education: "शिक्षा",
      skills: "कौशल",
      experience: "कार्य अनुभव",
      internships: "इंटर्नशिप",
      projects: "परियोजनाएँ",
      certifications: "प्रमाणपत्र",
      achievements: "उपलब्धियाँ और पुरस्कार",
      workshops: "कार्यशालाएँ और हैकथॉन",
      publications: "प्रकाशन",
      volunteering: "स्वयंसेवा",
      languages: "भाषाएँ",
      other: "अतिरिक्त विवरण",
    },
  },
  {
    code: "fr",
    label: "French",
    nativeLabel: "Français",
    dir: "ltr",
    locale: "fr-FR",
    sections: {
      summary: "Profil / Objectif",
      education: "Formation",
      skills: "Compétences",
      experience: "Expérience Professionnelle",
      internships: "Stages",
      projects: "Projets",
      certifications: "Certifications",
      achievements: "Distinctions et Prix",
      workshops: "Ateliers et Hackathons",
      publications: "Publications",
      volunteering: "Bénévolat",
      languages: "Langues Parlées",
      other: "Informations Complémentaires",
    },
  },
  {
    code: "de",
    label: "German",
    nativeLabel: "Deutsch",
    dir: "ltr",
    locale: "de-DE",
    sections: {
      summary: "Kurzprofil / Ziel",
      education: "Ausbildung",
      skills: "Kenntnisse",
      experience: "Berufserfahrung",
      internships: "Praktika",
      projects: "Projekte",
      certifications: "Zertifizierungen",
      achievements: "Auszeichnungen",
      workshops: "Workshops & Hackathons",
      publications: "Publikationen",
      volunteering: "Ehrenamt",
      languages: "Sprachen",
      other: "Weitere Angaben",
    },
  },
  {
    code: "es",
    label: "Spanish",
    nativeLabel: "Español",
    dir: "ltr",
    locale: "es-ES",
    sections: {
      summary: "Resumen / Objetivo",
      education: "Educación",
      skills: "Habilidades",
      experience: "Experiencia Laboral",
      internships: "Prácticas",
      projects: "Proyectos",
      certifications: "Certificaciones",
      achievements: "Logros y Premios",
      workshops: "Talleres y Hackathons",
      publications: "Publicaciones",
      volunteering: "Voluntariado",
      languages: "Idiomas",
      other: "Información Adicional",
    },
  },
  {
    code: "ar",
    label: "Arabic",
    nativeLabel: "العربية",
    dir: "rtl",
    locale: "ar-SA",
    sections: {
      summary: "الملخص / الهدف المهني",
      education: "التعليم",
      skills: "المهارات",
      experience: "الخبرة العملية",
      internships: "التدريب العملي",
      projects: "المشاريع",
      certifications: "الشهادات",
      achievements: "الإنجازات والجوائز",
      workshops: "ورش العمل والهاكاثون",
      publications: "المنشورات",
      volunteering: "العمل التطوعي",
      languages: "اللغات",
      other: "تفاصيل إضافية",
    },
  },
];

export function getResumeLanguagePack(code: string): ResumeLanguagePack {
  return RESUME_LANGUAGES.find((l) => l.code === code) ?? RESUME_LANGUAGES[0]!;
}
