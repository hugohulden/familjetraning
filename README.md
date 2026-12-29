# Familjeträning

Träningsapp på svenska för iPhone, installerad från hemskärmen. Planen för löpning, springgå, styrka, sim och fasta pass räknas ut i telefonen. Familjen delar pass i ett gemensamt flöde.

- **Träningsdatan** ligger bara i telefonen (IndexedDB). Säkerhetskopia och återställning finns under Mer.
- **Garmin** kopplas via Intervals.icu: Mer → Garmin-klocka.
- **Familjeflödet** kräver ett Supabase-projekt: [docs/supabase-setup.md](docs/supabase-setup.md). Utan det fungerar resten som vanligt.
- **Koppla in fler appar** i samma flöde: [docs/prompt-familjeflode.md](docs/prompt-familjeflode.md).

## Installera på telefonen

1. Öppna adressen i Safari.
2. Tryck på Dela → Lägg till på hemskärmen.
3. Öppna appen från hemskärmen och gör inställningarna **där**. Safari och hemskärmsappen har var sin lagring.

## Publicera

1. Slå på Pages en gång: Settings → Pages → Source: **GitHub Actions**.
2. Varje push till `main` testar, bygger och publicerar. Appen söker själv efter ny version när den öppnas.

## Utveckla

```bash
npm ci
npm run dev
npm test
npm run build
```

| Mapp | Innehåll |
|---|---|
| `src/plan` | Passtyper, övningar och de två färdiga profilerna |
| `src/engine` | Planlogik utan beroenden: ökning, smärtregler, flytt, statistik |
| `src/db` | Lagring, logg och säkerhetskopia |
| `src/sync` | Intervals.icu, hämta och skicka |
| `src/family` | Familjeflödet mot Supabase |
| `src/screens`, `src/ui` | Skärmar och byggdelar |
| `supabase` | SQL och notisfunktion |
| `proxy` | Reserv om Intervals.icu skulle blockera anrop från webbläsaren |

Lägg inga personuppgifter, familjekoder eller hemliga nycklar i repot.
