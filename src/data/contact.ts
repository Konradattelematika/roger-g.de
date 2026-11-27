// Kontakt fürs Team von Roger G – aufgeteilt nach Zuständigkeit (Wunsch Chris/hb, 27.11.2026).
// Quelle: hb-stage.info/kontakt und hb-management.info/kontakt (Stand 27.11.2026), Rollen in deren
// eigenen Worten: hb stage = Tourneen/Live-Events, hb management = Künstlermanagement.
// Genutzt vom Kontakt-Block (Contact.astro) und der Datenschutzerklärung.
export interface ContactTeam {
  key: string;
  name: string;
  /** kurze Rolle über dem Namen */
  role: string;
  /** wofür man sich dorthin wendet */
  topics: string[];
  formUrl: string;
  formLabel: string;
  mail: string;
}

export const CONTACT_TEAMS: ContactTeam[] = [
  {
    key: 'stage',
    name: 'hb stage GmbH',
    role: 'Live & Tour',
    topics: ['Gastspiele und Auftritte buchen', 'Veranstalter- und Venue-Anfragen', 'Tour und Live-Events'],
    formUrl: 'https://hb-stage.info/kontakt',
    formLabel: 'Anfrage an hb stage',
    mail: 'info@hb-stage.info',
  },
  {
    key: 'management',
    name: 'hb management',
    role: 'Management',
    topics: ['Presse und Interviews', 'TV, Film und Werbung', 'Kooperationen und Social Media'],
    // Formular mit Roger G vorausgewählt
    formUrl: 'https://hb-management.info/kontakt?kuenstler=roger-g',
    formLabel: 'Anfrage an hb management',
    mail: 'info@hb-management.info',
  },
];
