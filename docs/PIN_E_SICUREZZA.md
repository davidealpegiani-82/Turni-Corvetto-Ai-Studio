# PIN di accesso e sicurezza — Turni Corvetto

## Modello scelto da Davide (2 gennaio 2027)

Soluzione semplice approvata da Davide: **PIN unico suo, uguale su ogni
dispositivo, senza toccare Firebase**, sapendo che ferma i curiosi ma non
un tecnico determinato. Lo scopo è impedire a chi viene in possesso del
link di accedere liberamente all'app.

- Il PIN di 4 cifre lo sceglie Davide e non lo comunica a nessuno.
  Nel codice (`src/lib/pinConfig.ts`) vive solo la sua impronta:
  salt casuale + hash PBKDF2-SHA256 con 600.000 iterazioni.
- L'impronta si genera in locale con `tools/genera-impronta-pin.html`
  (pagina autonoma, nessuna rete, nessun salvataggio): Davide digita e
  conferma il PIN sul proprio dispositivo e incolla in chat solo il
  blocco salt + hash prodotto. Il PIN in chiaro non va mai scritto in
  codice, chat o documenti.
- Finché la configurazione è assente o non valida, l'app resta bloccata
  per tutti con messaggio chiaro: non esiste PIN di default e non
  esiste impostazione al primo avvio. Chi apre il link su un dispositivo
  pulito vede solo la schermata PIN e non può impostare un proprio PIN.
- Finché il PIN non è inserito correttamente, il componente principale
  dell'app non viene montato: non vengono mostrati turni, ferie,
  malattia o strumenti e non parte il caricamento dati dell'app.
- Dopo lo sblocco, la sessione resta valida 30 giorni su quel
  dispositivo/browser. La sessione è legata all'impronta corrente:
  cambiando PIN, le vecchie sessioni smettono di valere.
- Dopo 5 tentativi errati scatta un blocco temporaneo di 30 secondi,
  che raddoppia a ogni ulteriore errore fino a un massimo di 15 minuti.
- Da **Strumenti** si può bloccare subito l'app. Non c'è un cambio PIN
  dentro l'app, perché il PIN è unico e vive nel codice: per cambiarlo
  si rigenera l'impronta con lo strumento locale, si aggiorna
  `src/lib/pinConfig.ts` e si ripubblica.

## Limiti reali accettati

Il PIN è un **blocco lato client** contro curiosi e apertura casuale
del link, non autenticazione vera:

1. **Un tecnico determinato può aggirarlo.** Con gli strumenti di
   sviluppo del browser si può modificare il codice in esecuzione;
   inoltre l'impronta è nel codice pubblico e lo spazio totale è di
   10.000 combinazioni: l'hash lento (600.000 iterazioni) rende costoso
   provarle tutte offline, ma non impossibile per chi è motivato.
2. **Non protegge il backend.** Firebase e Supabase non vengono toccati
   da questo PIN: se le loro regole consentono accesso anonimo, chi
   conosce gli endpoint può raggiungere i dati senza passare dalla
   schermata PIN.
3. **Altri contenuti pubblici restano pubblici.** File statici del sito
   e del repository (standalone, firme, archivi) non sono nascosti dal
   PIN dell'app.
4. **Sessione sul dispositivo.** Chi usa il telefono già sbloccato di
   Davide entro i 30 giorni trova l'app aperta, salvo blocco manuale
   da Strumenti.

## Se un domani serve protezione vera

Autenticazione sul backend (per esempio Firebase Authentication con
regole restrittive applicate solo dopo l'integrazione, verifica RLS
Supabase, rimozione dei file sensibili pubblici). È un passo separato,
da fare con calma e con l'accesso amministrativo di Davide alla
console; la proposta di regole resta in
`docs/firebase-database.rules.json`, non applicata.
