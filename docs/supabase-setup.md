# Sätt upp familjeflödet

Görs en gång, i Supabase webbgränssnitt. Alla appar i familjen använder samma projekt. Menynamnen kan skilja sig lite, eftersom Supabase ändrar dem ibland.

## 1. Databas och familjekod

1. Skapa ett projekt på supabase.com, eller öppna ett tomt som du redan har. Välj en region i Europa.
2. Öppna **SQL Editor → New query**.
3. Klistra in hela [`supabase/schema.sql`](../supabase/schema.sql) och tryck **Run**.
4. Resultatet visar **familjekod**, 12 tecken. Spara den. Alla skriver in den en gång i sin app.

Filen kan köras igen utan att något försvinner. Behöver du se koden igen:

```sql
select code from public.families;
```

## 2. Tillåt anonym inloggning

**Authentication → Sign In / Providers → Allow anonymous sign-ins: på.** Spara.

Ingen behöver e-post eller lösenord. Den som loggar in ser ingenting förrän familjekoden är rätt.

## 3. Koppla in appen

Du behöver två värden från projektets **Connect** eller **Project Settings → API Keys**:

- Project URL, `https://….supabase.co`
- **Publishable key** (`sb_publishable_…`) eller den äldre **anon public**

Båda är publika. Använd aldrig `secret` eller `service_role`.

Lägg dem i [`.env`](../.env) på GitHub (pennan → Commit), så får alla telefoner dem automatiskt:

```
VITE_SUPABASE_URL=https://….supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_…
```

Du kan också skriva in dem i en enskild telefon under **Mer → Familj → Anslutning**.

Gå sedan med på varje telefon: **Mer → Familj**, skriv familjekoden och tryck **Gå med i familjen**.

## Gemensamma tider

Har du kört `schema.sql` före den 31 december 2026? Kör då även [`supabase/tider.sql`](../supabase/tider.sql) en gång på samma sätt som i steg 1. Då syns tiderna som pappa eller mamma väljer på bådas telefoner.

## 4. Notiser (kan göras senare)

1. Öppna `nycklar.html` på appens adress, alltså `https://<användare>.github.io/familjetraning/nycklar.html`, och tryck **Skapa nycklar**. De skapas i din webbläsare och skickas ingenstans. Låt sidan vara öppen.
2. I Supabase: **Edge Functions → Secrets**. Lägg till tre:

   | Namn | Värde |
   |---|---|
   | `VAPID_PUBLIC_KEY` | den publika nyckeln från sidan |
   | `VAPID_PRIVATE_KEY` | den hemliga nyckeln från sidan |
   | `VAPID_SUBJECT` | `mailto:` följt av en e-postadress du läser |

3. **Edge Functions → Deploy a new function → Via Editor**. Döp den till exakt `notify`. Ersätt exempelkoden med hela [`supabase/functions/notify/index.ts`](../supabase/functions/notify/index.ts) och tryck **Deploy function**.
4. På varje telefon: öppna appen **från hemskärmen**, gå till **Mer → Familj** och slå på **Notiser**. Kräver iOS 16.4 eller senare.

5. Påminnelsen på måndag morgon: **Integrations → Cron → Create job**. Namn `mandag`, schema `0 6 * * 1`, typ **Supabase Edge Function**, funktion `notify`, metod POST. Lägg till auth-headern om du får frågan (Add auth header with service key) och skriv `{"type":"monday"}` som body. Den kommer klockan 7 på vintern och 8 på sommaren, bara till pappa och mamma.

Byt inte nycklarna senare. Då måste alla stänga av och slå på notiserna igen.

## Om något krånglar

| Det här händer | Gör så här |
|---|---|
| "Koden stämmer inte" | Kontrollera koden med SQL-raden ovan |
| Det går inte att gå med alls | Kontrollera steg 2 och att adress och nyckel är rätt |
| "… finns redan i familjen" | Välj **Ja, det är jag** om det är samma person på en ny telefon. Annars välj ett annat namn |
| "Kunde inte hämta just nu" hela tiden | Gratisprojekt kan pausas när de inte används. Öppna projektet i Supabase och återställ det |
| Inga notiser | Titta under Edge Functions → notify → Logs. Kontrollera de tre hemligheterna |

## Byt familjekod

Den gamla koden slutar gälla. De som redan är med påverkas inte.

```sql
update public.families set code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)) returning code;
```
