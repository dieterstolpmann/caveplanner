// Läuft diese App als fremde Kopie, die noch auf die ursprüngliche Datenbank zeigt? Dann wird diese nicht
// angesprochen, sondern die Einrichtungs-Anleitung gezeigt (anleitung.js). Ohne Abhängigkeit zur Oberfläche.
import { FIREBASE_CONFIG } from './firebase-config.js';

const URSPRUNG_PROJEKT = 'caveplanner';
const URSPRUNG_ADRESSEN = ['dieterstolpmann.github.io', 'localhost', '127.0.0.1'];
const urspruenglich = FIREBASE_CONFIG?.projectId === URSPRUNG_PROJEKT;

export const FREMDE_KOPIE = urspruenglich && !URSPRUNG_ADRESSEN.includes(location.hostname);
export const URSPRUNG = urspruenglich && !FREMDE_KOPIE;
