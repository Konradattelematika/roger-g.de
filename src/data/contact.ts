// Kontakt fürs Team von Roger G – aufgeteilt nach Zuständigkeit, so wie Chris (hb) es am 27.11.2026
// geschickt hat: „Management & Presse: hb management“ und „Booking & Tourneeleitung: hb stage“,
// beide Tel. +49 221 3551750. Formular-URLs von hb-management.info/kontakt bzw. hb-stage.info/kontakt.
// Genutzt vom Kontakt-Block (Contact.astro) und der Datenschutzerklärung.
export interface ContactTeam {
  key: string;
  name: string;
  /** Zuständigkeit (Wortlaut hb) */
  role: string;
  /** wofür man sich dorthin wendet */
  topics: string[];
  formUrl: string;
  formLabel: string;
  mail: string;
  /** Anzeige */
  phone: string;
  /** tel:-Link */
  phoneHref: string;
}

export const CONTACT_TEAMS: ContactTeam[] = [
  {
    key: 'management',
    name: 'hb management',
    role: 'Management & Presse',
    topics: ['Presse und Interviews', 'TV, Film und Werbung', 'Kooperationen'],
    // Formular mit Roger G vorausgewählt
    formUrl: 'https://hb-management.info/kontakt?kuenstler=roger-g',
    formLabel: 'Anfrage an hb management',
    mail: 'info@hb-management.info',
    phone: '+49 221 3551750',
    phoneHref: 'tel:+492213551750',
  },
  {
    key: 'stage',
    name: 'hb stage',
    role: 'Booking & Tourneeleitung',
    topics: ['Auftritte und Gastspiele buchen', 'Veranstalter- und Venue-Anfragen', 'Tour und Live-Events'],
    formUrl: 'https://hb-stage.info/kontakt',
    formLabel: 'Anfrage an hb stage',
    mail: 'info@hb-stage.info',
    phone: '+49 221 3551750',
    phoneHref: 'tel:+492213551750',
  },
];
