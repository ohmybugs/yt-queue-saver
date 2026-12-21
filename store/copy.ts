// Store image texts and sample queue titles, one entry per listing language.
// The title of each screenshot comes first, its description second.
export interface Copy {
  locale: string;
  shots: [[string, string], [string, string], [string, string]];
  tagline: string;
  queues: string[][];
}

export const COPY: Record<string, Copy> = {
  en: {
    locale: 'en-US',
    shots: [
      [
        'Your YouTube queue, saved',
        'A reload or a closed tab no longer wipes it. Queues stay on this device, nothing is sent anywhere.',
      ],
      [
        'Restore it from YouTube',
        'One click on the button next to Create brings back the latest queue. Its menu has the others.',
      ],
      [
        'Pick up where you left off',
        'After a reload YouTube’s own queue comes back, in order. No playlists are created.',
      ],
    ],
    tagline: 'Your YouTube queue, saved.',
    queues: [
      [
        'Fresh pasta from scratch',
        'Ragù that cooks all afternoon',
        'Tiramisù, the classic way',
      ],
      [
        'Learn TypeScript in 20 minutes',
        'Generics explained',
        'Type narrowing',
        'Testing with node:test',
      ],
      ['Lo-fi beats to study to', 'Rainy night jazz', 'Piano for focus'],
      ['Climbing the Dolomites', 'Via ferrata for beginners'],
      [
        'Restoring a 1970s bike',
        'Truing a wheel',
        'Brakes that stop',
        'First ride',
      ],
      ['Sourdough, week one', 'Feeding the starter', 'The first loaf'],
    ],
  },
  it: {
    locale: 'it-IT',
    shots: [
      [
        'La tua coda di YouTube, salvata',
        'Un refresh o una tab chiusa non la cancellano più. Le code restano su questo dispositivo, non viene inviato nulla.',
      ],
      [
        'Ripristinala da YouTube',
        'Un click sul bottone accanto a Crea riporta l’ultima coda. Nel suo menu ci sono le altre.',
      ],
      [
        'Riprendi da dove eri rimasto',
        'Dopo un refresh torna la coda di YouTube, nello stesso ordine. Nessuna playlist viene creata.',
      ],
    ],
    tagline: 'La tua coda di YouTube, salvata.',
    queues: [
      [
        'Pasta fresca fatta in casa',
        'Il ragù che cuoce tutto il pomeriggio',
        'Tiramisù, la ricetta classica',
      ],
      [
        'Impara TypeScript in 20 minuti',
        'I generics spiegati',
        'Type narrowing',
        'Test con node:test',
      ],
      [
        'Lo-fi per studiare',
        'Jazz per notti di pioggia',
        'Pianoforte per concentrarsi',
      ],
      ['Arrampicata sulle Dolomiti', 'Vie ferrate per principianti'],
      [
        'Restauro di una bici anni ’70',
        'Centrare una ruota',
        'Freni che frenano',
        'Il primo giro',
      ],
      [
        'Lievito madre, prima settimana',
        'Rinfrescare il lievito',
        'La prima pagnotta',
      ],
    ],
  },
  fr: {
    locale: 'fr-FR',
    shots: [
      [
        'Votre file d’attente YouTube, enregistrée',
        'Une actualisation ou un onglet fermé ne l’effacent plus. Les files d’attente restent sur cet appareil, rien n’est envoyé.',
      ],
      [
        'Restaurez-la depuis YouTube',
        'Un clic sur le bouton à côté de Créer ramène la dernière file d’attente. Son menu contient les autres.',
      ],
      [
        'Reprenez là où vous en étiez',
        'Après une actualisation, la file d’attente de YouTube revient, dans l’ordre. Aucune playlist n’est créée.',
      ],
    ],
    tagline: 'Votre file d’attente YouTube, enregistrée.',
    queues: [
      [
        'Pâtes fraîches maison',
        'Un ragù qui mijote tout l’après-midi',
        'Le tiramisù classique',
      ],
      [
        'Apprendre TypeScript en 20 minutes',
        'Les génériques expliqués',
        'Le type narrowing',
        'Tester avec node:test',
      ],
      [
        'Lo-fi pour réviser',
        'Jazz pour nuits de pluie',
        'Piano pour se concentrer',
      ],
      ['Escalade dans les Dolomites', 'Via ferrata pour débutants'],
      [
        'Restaurer un vélo des années 70',
        'Dévoiler une roue',
        'Des freins qui freinent',
        'Première sortie',
      ],
      ['Levain, première semaine', 'Nourrir le levain', 'Le premier pain'],
    ],
  },
  de: {
    locale: 'de-DE',
    shots: [
      [
        'Deine YouTube-Warteschlange, gespeichert',
        'Neu laden oder ein geschlossener Tab löschen sie nicht mehr. Warteschlangen bleiben auf diesem Gerät, nichts wird gesendet.',
      ],
      [
        'Direkt auf YouTube wiederherstellen',
        'Ein Klick auf die Schaltfläche neben Erstellen holt die letzte Warteschlange zurück. Im Menü findest du die anderen.',
      ],
      [
        'Mach weiter, wo du aufgehört hast',
        'Nach dem Neuladen kommt die YouTube-Warteschlange zurück, in derselben Reihenfolge. Es wird keine Playlist erstellt.',
      ],
    ],
    tagline: 'Deine YouTube-Warteschlange, gespeichert.',
    queues: [
      [
        'Frische Pasta selbst gemacht',
        'Ragù, das den ganzen Nachmittag köchelt',
        'Tiramisù, ganz klassisch',
      ],
      [
        'TypeScript in 20 Minuten',
        'Generics erklärt',
        'Type Narrowing',
        'Testen mit node:test',
      ],
      ['Lo-Fi zum Lernen', 'Jazz für Regennächte', 'Klavier zum Konzentrieren'],
      ['Klettern in den Dolomiten', 'Klettersteige für Anfänger'],
      [
        'Ein Fahrrad aus den 70ern restaurieren',
        'Ein Laufrad zentrieren',
        'Bremsen, die bremsen',
        'Die erste Fahrt',
      ],
      ['Sauerteig, erste Woche', 'Den Sauerteig füttern', 'Das erste Brot'],
    ],
  },
  es: {
    locale: 'es-ES',
    shots: [
      [
        'Tu cola de YouTube, guardada',
        'Una recarga o una pestaña cerrada ya no la borran. Las colas se quedan en este dispositivo, no se envía nada.',
      ],
      [
        'Restáurala desde YouTube',
        'Un clic en el botón junto a Crear recupera la última cola. Su menú tiene las demás.',
      ],
      [
        'Sigue donde lo dejaste',
        'Tras una recarga vuelve la cola de YouTube, en orden. No se crea ninguna lista de reproducción.',
      ],
    ],
    tagline: 'Tu cola de YouTube, guardada.',
    queues: [
      [
        'Pasta fresca casera',
        'Un ragú que se cocina toda la tarde',
        'Tiramisú clásico',
      ],
      [
        'Aprende TypeScript en 20 minutos',
        'Genéricos explicados',
        'Type narrowing',
        'Tests con node:test',
      ],
      [
        'Lo-fi para estudiar',
        'Jazz para noches de lluvia',
        'Piano para concentrarse',
      ],
      ['Escalada en los Dolomitas', 'Vías ferratas para principiantes'],
      [
        'Restaurar una bici de los 70',
        'Centrar una rueda',
        'Frenos que frenan',
        'La primera salida',
      ],
      [
        'Masa madre, primera semana',
        'Alimentar la masa madre',
        'El primer pan',
      ],
    ],
  },
};
