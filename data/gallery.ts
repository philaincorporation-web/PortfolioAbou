// ─────────────────────────────────────────────────────────────
//  Galerie « Une excursion dans le temps »
//  Chaque scène = un décor (tableau) + éventuellement une photo encadrée.
//  Les décors défilent dans l'ordre ; modifie les légendes librement.
// ─────────────────────────────────────────────────────────────

export type Scene = {
  /** Décor plein écran */
  bg: string;
  /** Nom de l'époque affiché dans le compteur en bas */
  era: string;
  kind?: "intro" | "interlude" | "outro";
  numeral?: string;
  title?: string;
  text?: string;
  photo?: { src: string; w: number; h: number; alt: string };
  /** Côté de la photo (la légende va de l'autre côté) */
  side?: "left" | "right";
};

export const scenes: Scene[] = [
  { bg: "/01.webp", era: "Le seuil", kind: "intro" },
  {
    bg: "/02.webp",
    era: "Fondation",
    numeral: "I",
    title: "Les fondations",
    text: "Formé au management des organisations à l'ESSIG-USIA. Chaque cité commence par un plan.",
    photo: { src: "/galerie/3.jpg", w: 736, h: 1118, alt: "Abou en costume dans un bureau" },
    side: "right",
  },
  {
    bg: "/03.webp",
    era: "Académie",
    numeral: "II",
    title: "L'académie",
    text: "Aux côtés de DigieWomen School, pour former aux métiers du numérique.",
    photo: { src: "/galerie/1.jpg", w: 810, h: 953, alt: "Abou devant une bannière DigieWomen School" },
    side: "left",
  },
  {
    bg: "/04.webp",
    era: "Triomphe",
    numeral: "III",
    title: "Le triomphe",
    text: "5ᵉ lauréat du NASA Space Apps Challenge 2024.",
    photo: { src: "/galerie/10.jpg", w: 715, h: 477, alt: "Abou et son équipe au NASA Space Apps Challenge" },
    side: "right",
  },
  {
    bg: "/05.webp",
    era: "Forum",
    numeral: "IV",
    title: "Le forum",
    text: "Là où les projets se présentent, se discutent et se décident.",
    photo: { src: "/galerie/9.jpg", w: 1280, h: 720, alt: "Abou lors d'une rencontre institutionnelle" },
    side: "left",
  },
  { bg: "/06.webp", era: "Orage", kind: "interlude", title: "Puis le ciel change." },
  {
    bg: "/07.webp",
    era: "Résistance",
    numeral: "V",
    title: "Le gardien",
    text: "Tenir la ligne quand tout s'agite autour.",
    photo: { src: "/galerie/5.jpg", w: 809, h: 1120, alt: "Portrait d'Abou sur fond noir" },
    side: "right",
  },
  {
    bg: "/08.webp",
    era: "Tempête",
    numeral: "VI",
    title: "La tempête",
    text: "Avancer, même sous la pluie.",
    photo: { src: "/galerie/6.jpg", w: 731, h: 1166, alt: "Abou sous un parapluie, la nuit, sous la pluie" },
    side: "left",
  },
  {
    bg: "/09.webp",
    era: "Marbre",
    numeral: "VII",
    title: "Le marbre",
    text: "Ce qui reste d'un visage, c'est le trait.",
    photo: { src: "/galerie/4.jpg", w: 960, h: 1280, alt: "Portrait d'Abou au fusain" },
    side: "right",
  },
  {
    bg: "/10.webp",
    era: "Profondeurs",
    numeral: "VIII",
    title: "Les profondeurs",
    text: "Plonger dans le détail, là où naissent les interfaces.",
    photo: { src: "/galerie/2.jpg", w: 720, h: 1080, alt: "Portrait d'Abou devant un cercle lumineux" },
    side: "left",
  },
  {
    bg: "/11.webp",
    era: "Contemplation",
    numeral: "IX",
    title: "La contemplation",
    text: "Lecture, documentaires : regarder longtemps ce qui a su durer.",
    photo: { src: "/galerie/8.jpg", w: 832, h: 1248, alt: "Abou en noir et blanc devant la Joconde" },
    side: "right",
  },
  {
    bg: "/12.webp",
    era: "Envol",
    numeral: "X",
    title: "L'envol",
    text: "Ce qui renaît toujours : les liens qu'on tisse.",
    photo: { src: "/galerie/7.jpg", w: 1100, h: 1280, alt: "Abou et Emmanuel, DigieWomen School" },
    side: "left",
  },
  { bg: "/13.webp", era: "Le retour", kind: "outro" },
];
