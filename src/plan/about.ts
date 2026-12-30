/** Texterna under "Om passet": varför, hur det ska kännas och hur man gör. */
import { swimKind } from '../engine/swim';
import type { Session } from './types';

export interface About {
  why: string;
  feel: string;
  how: string[];
}

const SWIM: Record<string, string> = {
  Pyramid: 'Sträckorna ökar och minskar igen. Håll samma lugna fart på den längsta som på den kortaste.',
  'Lång sträcka': 'En längre sträcka i ett svep. Börja långsammare än du tror, så håller du hela vägen.',
  Dolme: 'Dolmen mellan låren håller benen uppe, så att armarna och rotationen får jobba.',
  Teknik: 'Korta sträckor där tekniken är viktigare än farten. Tänk på en sak åt gången.',
};

export function aboutSession(x: Session, foot = false): About | null {
  switch (x.type) {
    case 'lop':
      return x.variant === 'lang'
        ? {
            why: 'Långpasset är veckans viktigaste löppass för orken. Tiden på benen räknas, inte farten eller sträckan.',
            feel: 'Lugnt från början till slut. Du ska kunna prata i hela meningar även sista kvarten.',
            how: ['Börja långsammare än du vill de första tio minuterna.', 'Gå gärna en minut ibland, särskilt i uppförsbackar.', 'Ta med vatten om du är ute längre än en timme.', 'Ät något vanligt inom ett par timmar efteråt.'],
          }
        : {
            why: 'Ett kort, lugnt pass håller igång löpningen mellan långpassen utan att slita på kroppen.',
            feel: 'Lätt. Du ska kunna prata i hela meningar och känna att du orkar mer när du är klar.',
            how: ['Gå raskt i fem minuter innan du börjar springa.', 'Ta korta, lätta steg.', 'Sänk farten om du blir andfådd.', 'Gå några minuter på slutet.'],
          };
    case 'springga':
      return {
        why: 'Att växla mellan löpning och gång bygger upp löpningen i en takt som fötter, vader och senor hinner vänja sig vid.',
        feel: 'Lugnt hela vägen. Gå innan du blir trött, inte när du redan är det.',
        how: ['Gå den första biten som uppvärmning.', 'Ta korta, lätta steg när du springer.', 'Gå raskt i gångdelarna.', foot ? 'Känns foten mer än lite, gå resten av passet.' : 'Gör det ont, gå resten av passet.'],
      };
    case 'styrka':
      return {
        why:
          x.variant === 'B'
            ? 'Styrka B tränar baksidan av kroppen, axlarna och bålen. Det stöttar ryggen och höften när du springer och lyfter i vardagen.'
            : 'Styrka A tränar framsidan av benen, ryggen, bröstet och bålen. Starka ben avlastar knäna.',
        feel: 'Jobbigt på slutet av varje set, men du ska ha två till tre reps kvar. Du ska aldrig behöva ta i för fullt.',
        how: ['Växla mellan de två övningarna i paret och vila ungefär en minut emellan.', 'Sänk långsamt och lyft kontrollerat.', 'Andas ut när du lyfter.', 'Känns en övning fel, byt till en annan med samma syfte.', 'Tryck Så gör du under passet om du är osäker på en övning.'],
      };
    case 'sim': {
      const kind = x.swim ? swimKind(x.swim) : '';
      return {
        why: 'Simningen tränar orken och hela överkroppen utan stötar, så benen får vila från löpningen.',
        feel: 'Lugnt och jämnt. Du ska hinna hämta andan i vilan och kunna hålla samma fart på sista längden som på första.',
        how: [...(SWIM[kind] ? [SWIM[kind]] : ['Simma alla sträckor i samma fart. Blir de sista mycket långsammare började du för fort.']), 'Andas ut under vattnet hela tiden.', 'Ta några extra sekunders vila hellre än att öka andningen.'],
      };
    }
    default:
      if (/yin/i.test(x.title)) return { why: 'Lugna, långa positioner mjukar upp höfter, rygg och baksida lår efter veckans träning.', feel: 'Det ska strama, aldrig göra ont.', how: ['Andas lugnt och slappna av i positionen.', 'Använd kudde eller filt där det behövs.'] };
      if (/yoga/i.test(x.title)) return { why: 'Yogan tränar rörlighet, balans och bål, sådant som löpning och styrka lätt missar.', feel: 'Lagom ansträngande. Du ska kunna andas lugnt genom näsan.', how: ['Ta den enklare varianten när du är trött i benen.', 'Gå bara så långt i rörelsen att det känns bra.'] };
      if (/cross/i.test(x.title)) return { why: 'Ett blandat pass för både styrka och kondition. Här får pulsen gå upp.', feel: 'Jobbigt i perioder, men tekniken ska hålla hela tiden.', how: ['Välj lättare vikter än du tror i början.', foot ? 'Byt hopp mot steg om foten känns.' : 'Byt hopp mot steg om något gör ont.', 'Vila när du behöver, även om klassen kör på.'] };
      return null;
  }
}
