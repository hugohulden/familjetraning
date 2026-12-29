/** Övningar för hemmagymmet: kabelmaskin, skivstång, EZ-stång, plattor, bänk, chinsräcke och bord. Inga hantlar. */
export type Kind = 'skivstång' | 'kabel' | 'ez' | 'platta' | 'kropp';

export interface Exercise {
  id: string;
  name: string;
  kind: Kind;
  /** Kort rad i "Byt"-listan. */
  blurb: string;
  how: string[];
  /** Startvikt första gången. */
  start: number;
  /** Reps räknas per ben/sida eller i sekunder. */
  per?: 'ben' | 'sida';
  seconds?: boolean;
  alt: string[];
  custom?: boolean;
}

const X = (id: string, name: string, kind: Kind, start: number, blurb: string, how: string[], alt: string[], extra: Partial<Exercise> = {}): Exercise => ({ id, name, kind, start, blurb, how, alt, ...extra });

const LIST: Exercise[] = [
  // Ben – knä
  X('knaboj', 'Knäböj med skivstång', 'skivstång', 20, 'Skivstång på ryggen · grundövningen för benen', ['Stången på övre ryggen, fötter i axelbredd.', 'Sätt dig bakåt och ner, knäna följer tårna.', 'Tryck upp genom hela foten med rak rygg.'], ['boxknaboj', 'frontboj', 'kabelknaboj', 'bulgarisk']),
  X('boxknaboj', 'Boxknäböj mot bänken', 'skivstång', 20, 'Skivstång · sätt dig lätt på bänken, skonsamt för knän', ['Ställ bänken bakom dig.', 'Sätt dig långsamt tills du nuddar bänken.', 'Res dig direkt utan att slappna av.'], ['knaboj', 'frontboj', 'kabelknaboj', 'bulgarisk']),
  X('frontboj', 'Frontböj', 'skivstång', 20, 'Skivstång framför axlarna · rakare rygg', ['Vila stången på axlarnas framsida, armbågarna högt.', 'Gå rakt ner med upprätt bröst.', 'Tryck upp och håll armbågarna uppe.'], ['knaboj', 'boxknaboj', 'kabelknaboj', 'bulgarisk']),
  X('kabelknaboj', 'Knäböj i kabeln', 'kabel', 20, 'Håll handtaget mot bröstet · lättare att börja med', ['Kabeln i lägsta läget, handtaget mot bröstet.', 'Luta dig lätt bakåt mot vikten.', 'Sätt dig ner och res dig lugnt.'], ['knaboj', 'boxknaboj', 'frontboj', 'bulgarisk']),
  X('bulgarisk', 'Bulgarisk utfallsböj', 'platta', 0, 'Bakre foten på bänken · ett ben i taget', ['Bakre foten på bänken, främre foten en bit fram.', 'Sänk rakt ner tills låret är nästan vågrätt.', 'Tryck upp genom främre hälen. Håll en platta när det blir lätt.'], ['stepup', 'utfall', 'boxknaboj', 'kabelknaboj'], { per: 'ben' }),
  X('stepup', 'Step-up på bordet', 'platta', 0, 'Bordet som låda · ett ben i taget', ['Ställ bordet lågt och stadigt, lägre än knähöjd.', 'Hela foten på bordet. Kliv upp utan att skjuta ifrån med bakre foten.', 'Kliv ner långsamt. Håll en platta när det blir lätt.'], ['utfall', 'bulgarisk', 'kabelknaboj', 'boxknaboj'], { per: 'ben' }),
  X('utfall', 'Utfall bakåt', 'platta', 0, 'Kliv bakåt · snällt mot knäna', ['Kliv bakåt och sänk tills bakre knät nästan nuddar golvet.', 'Håll överkroppen rak.', 'Tryck tillbaka med främre benet.'], ['stepup', 'bulgarisk', 'kabelknaboj', 'boxknaboj'], { per: 'ben' }),
  // Ben – baksida
  X('rdl', 'Rumänsk marklyft', 'skivstång', 30, 'Skivstång · baksida lår och rumpa', ['Stå med stången mot låren, lätt böjda knän.', 'Skjut höften bakåt och låt stången följa benen.', 'Stanna när det stramar på baksidan och res dig med rumpan.'], ['kabeldrag', 'hoftlyft', 'goodmorning', 'marklyft']),
  X('marklyft', 'Marklyft', 'skivstång', 40, 'Skivstång från golvet · hela kroppen', ['Stången över mitten av foten.', 'Spänn magen, rak rygg, dra stången nära benen.', 'Sänk kontrollerat samma väg.'], ['rdl', 'kabeldrag', 'hoftlyft', 'goodmorning']),
  X('goodmorning', 'Good morning', 'skivstång', 20, 'Skivstång på ryggen · fäll i höften', ['Lätt stång på övre ryggen.', 'Fäll framåt i höften med rak rygg.', 'Res dig med rumpan.'], ['rdl', 'kabeldrag', 'hoftlyft', 'marklyft']),
  X('kabeldrag', 'Höftdrag i kabeln', 'kabel', 20, 'Repet mellan benen · skonsamt för ryggen', ['Stå med ryggen mot maskinen, repet mellan benen.', 'Skjut höften bakåt.', 'Sträck höften och knip med rumpan.'], ['rdl', 'hoftlyft', 'goodmorning', 'marklyft']),
  X('hoftlyft', 'Höftlyft med skivstång', 'skivstång', 30, 'Ryggen mot bänken · rumpan', ['Skulderbladen mot bänkens kant, stången över höften med något mjukt emellan.', 'Lyft höften tills kroppen är rak.', 'Håll en sekund och sänk lugnt.'], ['hoftlyft-ett', 'kabeldrag', 'rdl', 'goodmorning']),
  X('hoftlyft-ett', 'Höftlyft på ett ben', 'kropp', 0, 'På golvet · utan vikt', ['Ligg på rygg med ena foten i golvet.', 'Lyft höften tills kroppen är rak.', 'Sänk långsamt.'], ['hoftlyft', 'kabeldrag', 'rdl'], { per: 'ben' }),
  // Vader
  X('vadpress', 'Vadpress', 'platta', 0, 'Framfoten på 20 kg-plattan', ['Framfoten på plattan, hälen utanför.', 'Sänk hälen långsamt.', 'Tryck upp så högt du kan och håll en sekund.'], ['vad-ett', 'vad-stang', 'vad-sitt']),
  X('vad-ett', 'Vadpress på ett ben', 'platta', 0, 'Framfoten på plattan · tyngre', ['Som vadpress men ett ben i taget.', 'Håll i dig för balansen.', 'Långsamt ner.'], ['vadpress', 'vad-stang', 'vad-sitt'], { per: 'ben' }),
  X('vad-stang', 'Vadpress med skivstång', 'skivstång', 20, 'Stången på ryggen', ['Stången på övre ryggen.', 'Tryck upp på tå.', 'Sänk långsamt.'], ['vadpress', 'vad-ett', 'vad-sitt']),
  X('vad-sitt', 'Sittande vadpress', 'skivstång', 20, 'Sitt på bänken med stången över låren', ['Sitt på bänken, framfoten på plattan, stången nära knäna med något mjukt under.', 'Tryck upp hälarna.', 'Sänk långsamt.'], ['vadpress', 'vad-ett', 'vad-stang']),
  // Tryck
  X('bank', 'Bänkpress', 'skivstång', 20, 'Skivstång på bänk · bröst och armar', ['Skulderbladen ihop, fötterna i golvet.', 'Sänk stången lugnt till bröstet.', 'Tryck rakt upp. Kör gärna med passning.'], ['bank-smal', 'kabelpress', 'armhavning', 'golvpress']),
  X('bank-smal', 'Smal bänkpress', 'skivstång', 20, 'Smalare grepp · mer baksida arm', ['Händerna i axelbredd.', 'Armbågarna nära kroppen.', 'Tryck rakt upp.'], ['bank', 'kabelpress', 'armhavning', 'golvpress']),
  X('golvpress', 'Golvpress', 'skivstång', 20, 'Ligg på golvet · skonsamt för axlarna', ['Ligg på rygg på golvet med böjda knän.', 'Sänk tills överarmarna nuddar golvet.', 'Tryck upp.'], ['bank', 'kabelpress', 'armhavning', 'bank-smal']),
  X('kabelpress', 'Bröstpress i kabeln', 'kabel', 10, 'Stående · tryck framåt', ['Stå med ryggen mot maskinen, ett steg fram.', 'Tryck handtagen framåt i brösthöjd.', 'Gå långsamt tillbaka.'], ['bank', 'armhavning', 'golvpress', 'bank-smal']),
  X('armhavning', 'Armhävningar', 'kropp', 0, 'Händerna på bänken om det är tungt', ['Händerna under axlarna, kroppen rak.', 'Sänk bröstet mot golvet eller bänken.', 'Tryck upp.'], ['bank', 'kabelpress', 'golvpress', 'bank-smal']),
  X('axelpress', 'Stående axelpress', 'skivstång', 20, 'Skivstång rakt upp · axlar och bål', ['Stången vid nyckelbenen, spänn mage och rumpa.', 'Tryck rakt upp och för huvudet lite framåt.', 'Sänk lugnt.'], ['axelpress-sitt', 'axelpress-kabel', 'axelpress-ez', 'armhavning']),
  X('axelpress-sitt', 'Sittande axelpress', 'skivstång', 20, 'Sitt på bänken · stadigare rygg', ['Sitt rakt på bänken.', 'Tryck stången rakt upp.', 'Sänk till hakan.'], ['axelpress', 'axelpress-kabel', 'axelpress-ez']),
  X('axelpress-ez', 'Axelpress med EZ-stång', 'ez', 10, 'Lättare stång · snällare grepp', ['Samma som axelpress men med EZ-stången.', 'Spänn magen.', 'Tryck rakt upp.'], ['axelpress', 'axelpress-sitt', 'axelpress-kabel']),
  X('axelpress-kabel', 'Axelpress i kabeln', 'kabel', 5, 'En arm i taget', ['Kabeln lågt, handtaget vid axeln.', 'Tryck rakt upp.', 'Byt arm.'], ['axelpress', 'axelpress-sitt', 'axelpress-ez'], { per: 'sida' }),
  // Drag
  X('rodd', 'Sittande rodd i kabeln', 'kabel', 20, 'Kabel · rygg och hållning', ['Sitt med rak rygg och lätt böjda knän.', 'Dra handtaget mot magen och knip ihop skulderbladen.', 'Släpp fram långsamt.'], ['rodd-bred', 'rodd-stang', 'latsdrag', 'chins']),
  X('rodd-bred', 'Rodd med brett grepp', 'kabel', 20, 'Kabel · mer övre rygg', ['Brett grepp, dra mot bröstet.', 'Armbågarna ut.', 'Släpp fram långsamt.'], ['rodd', 'rodd-stang', 'latsdrag', 'chins']),
  X('rodd-stang', 'Skivstångsrodd', 'skivstång', 20, 'Framåtlutad med stång', ['Fäll framåt i höften med rak rygg.', 'Dra stången mot magen.', 'Sänk kontrollerat.'], ['rodd', 'rodd-bred', 'latsdrag', 'chins']),
  X('latsdrag', 'Latsdrag i kabeln', 'kabel', 25, 'Kabel · samma muskler som chins', ['Greppa lite bredare än axlarna.', 'Dra stången till övre bröstet.', 'Släpp upp långsamt.'], ['chins', 'chins-under', 'rodd-bred', 'rodd-stang']),
  X('chins', 'Chins', 'kropp', 0, 'I räcket · för dig som klarar minst några stycken', ['Häng med raka armar.', 'Dra upp hakan över räcket.', 'Sänk långsamt hela vägen.'], ['latsdrag', 'chins-under', 'rodd-bred', 'rodd-stang']),
  X('chins-under', 'Chins med underhandsgrepp', 'kropp', 0, 'Handflatorna mot dig · lite lättare', ['Handflatorna mot dig.', 'Dra upp hakan över räcket.', 'Sänk långsamt.'], ['latsdrag', 'chins', 'rodd-bred', 'rodd-stang']),
  X('nedsankning', 'Långsamma nedsänkningar', 'kropp', 0, 'I räcket · vägen till din första chins', ['Kliv upp på bordet så att hakan är över räcket.', 'Sänk dig så långsamt du kan, 3–5 sekunder.', 'Kliv upp igen.'], ['latsdrag', 'chins-under']),
  X('facepull', 'Face pulls i kabeln', 'kabel', 10, 'Rep i ansiktshöjd · axlar och hållning', ['Kabeln i ansiktshöjd.', 'Dra repet mot ansiktet, armbågarna högt.', 'Håll en sekund.'], ['omvand-flyes', 'rodd-bred']),
  X('omvand-flyes', 'Omvända flyes i kabeln', 'kabel', 5, 'En arm i taget · baksida axel', ['Kabeln i axelhöjd.', 'För armen rakt ut åt sidan.', 'Långsamt tillbaka.'], ['facepull', 'rodd-bred'], { per: 'sida' }),
  // Bål
  X('pallof', 'Pallof press i kabeln', 'kabel', 10, 'Stå emot vridningen · bål', ['Stå med sidan mot maskinen, handtaget mot bröstet.', 'Tryck rakt fram och håll emot vridningen.', 'Tillbaka långsamt. Byt sida.'], ['kabelvrid', 'knalyft', 'sidoplanka', 'deadbug'], { per: 'sida' }),
  X('kabelvrid', 'Vridning i kabeln', 'kabel', 10, 'Dra snett neråt · bål', ['Kabeln högt, raka armar.', 'Vrid och dra snett ner mot andra höften.', 'Långsamt tillbaka. Byt sida.'], ['pallof', 'knalyft', 'sidoplanka', 'deadbug'], { per: 'sida' }),
  X('knalyft', 'Hängande knälyft', 'kropp', 0, 'I räcket · nedre magen', ['Häng i räcket.', 'Dra upp knäna mot bröstet utan att gunga.', 'Sänk långsamt.'], ['pallof', 'kabelvrid', 'deadbug', 'sidoplanka']),
  X('deadbug', 'Dead bug', 'kropp', 0, 'På rygg · lugn bålövning', ['Ligg på rygg, armar och knän upp.', 'Sträck ut motsatt arm och ben med svanken i golvet.', 'Byt sida.'], ['sidoplanka', 'pallof', 'knalyft', 'kabelvrid'], { per: 'sida' }),
  X('sidoplanka', 'Sidoplanka', 'kropp', 0, 'Håll i sekunder · sidan av bålen', ['Armbågen under axeln.', 'Lyft höften så att kroppen är rak.', 'Håll och andas. Byt sida.'], ['deadbug', 'pallof', 'knalyft', 'kabelvrid'], { per: 'sida', seconds: true }),
  // Armar
  X('ezcurl', 'EZ-curl', 'ez', 10, 'EZ-stång · framsida arm', ['Armbågarna stilla vid sidan.', 'Curla upp utan att gunga.', 'Sänk långsamt.'], ['kabelcurl', 'chins-under']),
  X('kabelcurl', 'Curl i kabeln', 'kabel', 10, 'Kabel · jämnt motstånd', ['Kabeln lågt.', 'Curla upp.', 'Sänk långsamt.'], ['ezcurl', 'chins-under']),
  X('franskpress', 'Fransk press', 'ez', 10, 'EZ-stång · baksida arm', ['Ligg på bänken, stången över bröstet.', 'Böj armbågarna och sänk mot pannan.', 'Sträck upp.'], ['pushdown', 'bank-smal']),
  X('pushdown', 'Pushdown i kabeln', 'kabel', 10, 'Kabel · baksida arm', ['Kabeln högt, armbågarna vid sidan.', 'Tryck ner tills armarna är raka.', 'Långsamt upp.'], ['franskpress', 'bank-smal']),
];

const MAP = new Map(LIST.map((e) => [e.id, e]));

export function getExercise(id: string, custom: { id: string; name: string }[] = []): Exercise {
  const e = MAP.get(id);
  if (e) return e;
  const c = custom.find((x) => x.id === id);
  return X(id, c?.name ?? 'Egen övning', 'skivstång', 10, 'Egen övning', [], [], { custom: true });
}
/** Kort namn i löpande text: "Sittande rodd i kabeln" → "rodd". */
export const shortName = (e: Exercise) => (e.custom ? e.name : e.name.replace(/ (med skivstång|i kabeln|på bordet|mot bänken|med brett grepp)$/, '').replace(/^(Sittande|Stående|Hängande) /, '').toLowerCase());
export const allExerciseIds = () => LIST.map((e) => e.id);

export interface GymSlot {
  id: string;
  ex: string;
  /** Byts in i vartannat block om 8 veckor för variation. */
  alt?: string;
  reps: [number, number];
  /** Övningar med annat repsintervall än platsen. */
  repsBy?: Record<string, [number, number]>;
  /** Valet sparas alltid (chins eller latsdrag). */
  remember?: boolean;
  /** Visas bara när platsen ovanför har den här övningen. */
  onlyWith?: { slot: string; ex: string };
}
export interface GymPair {
  name: string;
  from?: number;
  slots: GymSlot[];
}

const CORE: Record<string, [number, number]> = { sidoplanka: [30, 45], knalyft: [8, 12], deadbug: [8, 10], pallof: [10, 12], kabelvrid: [10, 12] };

export const GYM: Record<'A' | 'B', { warmup: string; pairs: GymPair[]; cooldown: string }> = {
  A: {
    warmup: '5 min: rask gång eller hopprep, 10 knäböj utan vikt, armcirklar och ett lätt set av första övningen.',
    pairs: [
      { name: 'Par 1', slots: [{ id: 'A1', ex: 'knaboj', reps: [8, 10] }, { id: 'A2', ex: 'rodd', alt: 'rodd-bred', reps: [10, 12] }] },
      { name: 'Par 2', slots: [{ id: 'A3', ex: 'stepup', alt: 'utfall', reps: [8, 10] }, { id: 'A4', ex: 'bank', reps: [8, 10] }] },
      { name: 'Par 3', slots: [{ id: 'A5', ex: 'vadpress', alt: 'vad-sitt', reps: [12, 15] }, { id: 'A6', ex: 'pallof', alt: 'knalyft', reps: [10, 12], repsBy: CORE }] },
      { name: 'Par 4', from: 5, slots: [{ id: 'A7', ex: 'ezcurl', reps: [10, 12] }, { id: 'A8', ex: 'franskpress', reps: [10, 12] }] },
    ],
    cooldown: '3 min stretch: lår, vader, bröst och rygg.',
  },
  B: {
    warmup: '5 min: rask gång eller hopprep, armcirklar och 10 höftlyft på golvet. Ett lätt set av första övningen.',
    pairs: [
      {
        name: 'Par 1',
        slots: [
          { id: 'B1', ex: 'rdl', reps: [8, 10] },
          { id: 'B2', ex: 'latsdrag', reps: [10, 12], repsBy: { chins: [3, 10], 'chins-under': [3, 10] }, remember: true },
          { id: 'B2n', ex: 'nedsankning', reps: [3, 3], onlyWith: { slot: 'B2', ex: 'latsdrag' } },
        ],
      },
      { name: 'Par 2', slots: [{ id: 'B3', ex: 'bulgarisk', reps: [8, 10] }, { id: 'B4', ex: 'axelpress', reps: [8, 10] }] },
      { name: 'Par 3', slots: [{ id: 'B5', ex: 'hoftlyft', reps: [10, 12] }, { id: 'B6', ex: 'deadbug', alt: 'sidoplanka', reps: [8, 10], repsBy: CORE }] },
      { name: 'Avslutning', from: 5, slots: [{ id: 'B7', ex: 'facepull', reps: [12, 15] }] },
    ],
    cooldown: '3 min stretch: baksida lår, höft, bröst och axlar.',
  },
};
