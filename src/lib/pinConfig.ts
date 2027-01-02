// Configurazione del PIN unico di accesso.
//
// Davide genera salt e hash in locale con tools/genera-impronta-pin.html
// e incolla qui sotto il blocco prodotto. Il PIN in chiaro non deve mai
// essere scritto in questo file, in chat o in qualsiasi altro posto.
//
// Finché PIN_CONFIG è null (o non valido), l'app resta bloccata per tutti:
// non esiste un PIN di default e non esiste un'impostazione al primo avvio.

export interface PinConfig {
  version: 1;
  algorithm: 'PBKDF2-SHA256';
  iterations: number;
  salt: string; // base64, 16 byte
  hash: string; // base64, 32 byte
}

// Esempio di forma (valori finti, NON validi):
// export const PIN_CONFIG: PinConfig | null = {
//   version: 1,
//   algorithm: 'PBKDF2-SHA256',
//   iterations: 600000,
//   salt: '....',
//   hash: '....',
// };
export const PIN_CONFIG: PinConfig | null = {
  version: 1,
  algorithm: 'PBKDF2-SHA256',
  iterations: 600000,
  salt: 'VwhBkJaiU4rU0Jvvge+LXg==',
  hash: '2g8KRGUwSl7ZpzrOK6RpJtcu2kMF+3BHfQODYSBAw/Q=',
};
