# Prompt: koppla in familjeflödet i en annan app

Klistra in texten nedan i Claude Code med den andra appens repo öppet. Fyll i namn och färg först. Förslag från skissen: löpappen `#2E7D4F`, den fjärde appen `#C2417A`.

---

Koppla in vårt gemensamma familjeflöde i den här appen. Det finns redan och används av appen i det publika repot `hugohulden/familjetraning`. Läs det repot först och återanvänd koden så långt det går. Ändra inte resten av appen.

**Standardnamn:** ‹namn› · **Standardfärg:** ‹#RRGGBB›

## Kopiera och anpassa

- `src/family/client.ts`, `feed.ts`, `image.ts`, `push.ts`
- `src/screens/Family.tsx` (flöde och profil), `FamilySettings.tsx` (gå med, namn, notiser) och `Share.tsx`
- `public/push-sw.js`, inladdad med `importScripts: ['push-sw.js']` i `vite.config.ts` och med i `globIgnores`
- Beroendet `@supabase/supabase-js`

Skapa **inte** en ny databas, bucket eller edge function. `supabase/` i familjetraning är facit och ändras bara där.

## Anslutning

- `VITE_SUPABASE_URL` och `VITE_SUPABASE_ANON_KEY` ska ha samma värden som i familjetraning. Båda är publika. Lägg aldrig familjekod, `service_role`/`secret` eller VAPID-nycklar i repot.
- Apparna ligger på samma domän (`github.io`) och delar därför localStorage och IndexedDB i webbläsaren. Byt `storageKey` i `client.ts` från `familj-inloggning` till ett eget namn, till exempel `familj-inloggning-‹app›`. Annars tar apparna över varandras inloggning.
- Gå med: `signInAnonymously()`, sedan `rpc('join_family', { family_code, member_name, member_color, take_over })`. Svaret har `status`:
  - `ok`: spara `family_id` och `user_id` i telefonen.
  - `wrong_code`: visa "Koden stämmer inte".
  - `taken`: fråga om det är samma person på en ny telefon. Om ja, anropa igen med `take_over: true`. Då följer de gamla inläggen med.

## Så ser ett inlägg ut (tabellen `posts`)

| Fält | Innehåll |
|---|---|
| `id` | uuid som appen skapar i förväg, så att ett nytt försök inte ger dubbletter |
| `family_id`, `user_id` | från `join_family` |
| `kind` | `lop`, `springga`, `styrka`, `sim`, `fast` eller `annat` |
| `title` | 1–80 tecken, till exempel "Långpass". Notisen blir "‹namn› körde ‹title›" |
| `stats` | JSON enligt nedan |
| `text` | egen rad, högst 500 tecken, får vara tom |
| `photos` | högst 6 sökvägar i bucketen |
| `created_at` | när personen tryckte Dela |

`stats`, där bara `date` är obligatoriskt:

```ts
{
  date: string;        // passets dag, 'ÅÅÅÅ-MM-DD'. Styr "veckans pass" och "i år"
  minutes?: number;
  km?: number;         // löpning
  meters?: number;     // simning
  exercises?: number;  // styrka
  sets?: number;
  highlight?: string;  // kort rad, t.ex. en ny högsta vikt
  counts?: boolean;    // false = rörlighet, räknas inte som pass
}
```

Utelämna fält som saknas. Skicka inte 0 eller null.

- **Bilder:** privat bucket `familjebilder`, sökväg `‹family_id›/‹user_id›/‹uuid›.jpg`. Bara JPEG, högst 2 MB. Krymp till cirka 300 kB med `shrink()`, som också tar bort platsinfo. Visa med `createSignedUrl`.
- **Reaktioner:** tabellen `reactions` med `emoji` = `eld`, `hjarta`, `tumme` eller `applad`. En av varje sort per person och inlägg. Rita ikonerna, använd inte emoji.
- **Radera:** bara egna inlägg. Ta bort bilderna först, sedan raden.
- **Notiser:** efter ett sparat inlägg `functions.invoke('notify', { body: { type: 'post', id } })`, efter en reaktion `{ type: 'reaction', id: ‹inläggets id›, emoji }`. Den publika VAPID-nyckeln hämtas med `{ type: 'key' }`. Prenumerationen sparas i `push_subs`.

## Regler

- Ingenting delas utan att man trycker **Dela**. Efter ett avslutat pass visas skärmen med ifylld sammanfattning, Ta bild / Välj bild, egen rad och Dela / Inte nu.
- Dela aldrig smärta, känsla, vikt, mat eller puls.
- Utan nät köas inlägget i IndexedDB och skickas när nätet är tillbaka.
- Svarar inte Supabase visas "Kunde inte hämta just nu". Resten av appen ska fungera som vanligt.
- Appens egna data ska inte flyttas eller göras om. Lägg till nya tabeller i Dexie med ett nytt versionsnummer.

## Klart när

1. Tester och bygge går igenom.
2. Fel kod, upptaget namn, delning med bild, reaktion, radering av eget inlägg och delning utan nät är provade.
3. Ett inlägg från den här appen syns i familjetraning, och tvärtom.
