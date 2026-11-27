// ─────────────────────────────────────────────────────────────
//  Contenu du portfolio : modifie ce fichier avec tes infos.
//  image / video : chemins dans /public (ex: "/projets/1.jpg").
//  Sans image ni vidéo, une illustration est générée automatiquement.
// ─────────────────────────────────────────────────────────────

export type Project = {
  title: string;
  /** Secteur / type de projet, affiché sous le titre */
  client: string;
  /** Année (optionnelle) */
  year?: string;
  role: string;
  description: string;
  tags: string[];
  /** Lien vers le site en ligne */
  url: string;
  /** Deux couleurs pour l'illustration générée (si pas d'image) */
  colors: [string, string];
  image?: string;
  video?: string;
};

import type { IconName } from "./icons";

export const profile: {
  name: string;
  firstName: string;
  role: string;
  location: string;
  photo: string;
  headline: string;
  about: string;
  disciplines: string;
  availability: string;
  email: string;
  phone: string;
  socials: { label: string; icon: IconName; href: string }[];
} = {
  name: "Abou Bakayoko",
  firstName: "Abou",
  role: "Gestion des organisations · Web design",
  location: "Libreville, Gabon",
  photo: "/ABOU.jpeg",
  headline: "Projets choisis, reliés comme un livre.",
  about:
    "Formé au management des organisations à l'ESSIG-USIA, je conçois des plateformes web pour le tourisme, la formation, les médias et le monde associatif au Gabon : du cadrage du projet à la maquette Figma, jusqu'à la mise en ligne.",
  disciplines: "Gestion de projet · Web design · Figma",
  availability: "Disponible pour de nouveaux projets",
  email: "aboub8240@gmail.com",
  phone: "+241 60 04 63 54",
  socials: [
    { label: "LinkedIn", icon: "linkedin", href: "https://www.linkedin.com/in/abou-bakayoko-b4426b214" },
    { label: "TikTok", icon: "tiktok", href: "https://www.tiktok.com/@aboubakayoko446" },
    { label: "Instagram", icon: "instagram", href: "https://www.instagram.com/boub9572" },
  ],
};

/** Parcours (issu du CV) */
export const cv = {
  education: [
    { years: "2024–2025", school: "ESSIG-USIA", detail: "Licence 3 — Management des organisations" },
    { years: "2022–2023", school: "ESSIG-USIA", detail: "Licence 2 — Management et gestion des organisations · DUT" },
    { years: "2021–2022", school: "ESSIG-USIA", detail: "Licence 1 — Management et gestion des organisations" },
    { years: "2020–2021", school: "Junior Achievement Gabon", detail: "Certificat de formation aux soft skills" },
    { years: "2019–2020", school: "Lycée Paul Emane Eyegue (Oloumi)", detail: "Baccalauréat A1" },
  ],
  skills: [
    "Maquettes web design (Figma)",
    "Gestion de projet (Trello)",
    "Outils collaboratifs",
    "Pack Office (Word, Excel)",
    "SAGE Comptabilité i7",
  ],
  award: { title: "5ᵉ lauréat", detail: "NASA Space Apps Challenge 2024" },
  languages: ["Français — courant", "Anglais — intermédiaire"],
  interests: ["Lecture", "Documentaires", "Football"],
};

export const projects: Project[] = [
  {
    title: "RÈRA",
    client: "Tourisme · Pointe Denis",
    role: "Design & développement",
    description:
      "Plateforme de découverte et de réservation pour Pointe Denis : séjours, hébergements, activités, navette maritime et une offre RÈRA Business pour les séminaires d'entreprise.",
    tags: ["Réservation", "Tourisme", "Bilingue"],
    url: "https://rera-project.vercel.app/",
    image: "/projets/1.jpg",
    colors: ["#10283a", "#f2c14e"],
  },
  {
    title: "GabonMICE",
    client: "Tourisme d'affaires",
    role: "Design & développement",
    description:
      "Plateforme du tourisme d'affaires au Gabon : salles, hébergements, offres et circuits réunis en un seul outil, avec prestataires labellisés, réservation en ligne et carte interactive.",
    tags: ["MICE", "Réservation", "Carte interactive"],
    url: "https://gabon-mince-vbeta.vercel.app/",
    image: "/projets/2.jpg",
    colors: ["#1e3a2a", "#f08a24"],
  },
  {
    title: "GabPlanner",
    client: "SaaS · Sécurité",
    role: "Design & développement",
    description:
      "Solution tout-en-un pour planifier, organiser et suivre les équipes de sécurité : planning intelligent, suivi en temps réel et rapports.",
    tags: ["SaaS", "Planning", "Temps réel"],
    url: "https://portail-gabplanner.vercel.app/",
    image: "/projets/3.jpg",
    colors: ["#0f1a3a", "#f5a524"],
  },
  {
    title: "Phila Academy",
    client: "Formation",
    role: "Design & développement",
    description:
      "Site d'un centre de formation aux compétences numériques et professionnelles, en ligne et en présentiel : catalogue de formations et espace apprenant.",
    tags: ["E-learning", "Catalogue", "Espace membre"],
    url: "https://phila-academy-inc.vercel.app/",
    image: "/projets/4.jpg",
    colors: ["#14235c", "#e5242b"],
  },
  {
    title: "DIWA MAG",
    client: "Média · Magazine",
    role: "Design & développement",
    description:
      "Magazine en ligne de l'actualité du numérique au Gabon, en Afrique et dans le monde, porté par les DigieWomen Awards Africa : rubriques, articles, vidéos et newsletter.",
    tags: ["Magazine", "Éditorial", "Newsletter"],
    url: "https://www.diwaamag.com/",
    image: "/projets/5.jpg",
    colors: ["#141414", "#e2b33c"],
  },
  {
    title: "DigieWomen School",
    client: "Formation numérique",
    role: "Design & développement",
    description:
      "Centre de formation aux métiers du numérique et de l'agro-pastoral : cybersécurité, marketing digital, IA, web design. Site installable comme application.",
    tags: ["Formation", "PWA", "Catalogue"],
    url: "https://digiewomen-school.vercel.app/",
    image: "/projets/6.jpg",
    colors: ["#1b1b1b", "#22a20f"],
  },
  {
    title: "Grenier Communautaire",
    client: "Association · Solidarité",
    role: "Design & développement",
    description:
      "Site d'une association qui collecte, trie et redistribue des biens utiles : dons, bénévolat, agenda des collectes et actualités. « Faire du bien, chaque jour. »",
    tags: ["Associatif", "Dons", "Bénévolat"],
    url: "https://www.greniercommunautaire.org/",
    image: "/projets/7.jpg",
    colors: ["#2a0f1e", "#b3135a"],
  },
];

/** Nom de domaine lisible, ex: "diwaamag.com" */
export const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** Numéro de double page dans le livre (0 = couverture) */
export const SPREADS = {
  about: 1,
  parcours: 2,
  project: (i: number) => i + 3,
  contact: projects.length + 3,
};
