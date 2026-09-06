/* ============================================================
   research — stage 3.1 "מצב-מחקר": the consent + export card.

   Lives INSIDE the parent dashboard (additive — the gate flow
   stays gate → dashboard), default OFF: the export button is
   born disabled and the checkbox is the only key. Nothing is
   sent anywhere; pressing the button drops ONE local blob file
   of aggregates (see researchData.ts for the honesty contract).

   e2e contract notes (tests/e2e/research.spec.ts + the pinned
   parentlens.spec.ts contracts): the card id is 'research-card',
   the checkbox 'research-consent', the button 'research-export'.
   It deliberately uses `parent-card-title` (NOT `.parent-title`)
   and never reuses `.parent-zone-row`, and no label here
   contains "חזרה" — the parent specs pin all three.
   ============================================================ */

import { h } from '../components/common/el';
import {
  downloadResearchAggregates,
  grantResearchConsent,
  researchConsentDay,
  revokeResearchConsent,
} from './researchData';

export function researchCard(): HTMLElement {
  const checkbox = h('input', { type: 'checkbox', id: 'research-consent' }) as HTMLInputElement;
  const state = h('p', {
    class: 'parent-line research-state',
    id: 'research-state',
    'aria-live': 'polite',
  });
  const button = h(
    'button',
    {
      class: 'ui-btn ui-btn--primary research-export',
      id: 'research-export',
      type: 'button',
    },
    'הוֹרָדַת קוֹבֶץ הָאֲגֻדִּים (JSON)',
  ) as HTMLButtonElement;

  const sync = (): void => {
    const day = researchConsentDay();
    checkbox.checked = day !== null;
    button.disabled = day === null;
    state.textContent =
      day === null
        ? 'בְּרֶרֶת מַחְדָּל הַיְצוּא סָגוּר. הַהַסְכָּמָה הִיא הַמַּפְתֵּחַ — וְאֶפְשָׁר לַחְזֹר בָּהּ בְּכָל רֶגַע.'
        : `הַהַסְכָּמָה רְשׁוּמָה עַל הַמָּכָשִׁיר (${day}). הַסָּרַת הַסִּימוּן מוֹחֶקֶת גַּם אֶת הַמִּזְהֶה הָאֲנוֹנִימִי.`;
  };
  sync();

  checkbox.addEventListener('change', () => {
    if (checkbox.checked) grantResearchConsent();
    else revokeResearchConsent();
    sync();
  });

  button.addEventListener('click', () => {
    try {
      downloadResearchAggregates();
    } catch {
      /* consent gone between paint and press — the state line stays the truth */
    }
    sync();
  });

  return h(
    'section',
    { class: 'parent-card parent-research', id: 'research-card', 'aria-label': 'ייצוא למחקר' },
    h('h3', { class: 'parent-card-title' }, 'יְצוּא לְמַחְקָר'),
    h(
      'p',
      { class: 'parent-line' },
      'קוֹבֶץ אֶחָד — סְפִירוֹת בִּלְבָד: כַּמָּה מִשְׂחָקִים הֻשְׁלְמוּ, בְּאֵילוּ אֲזוֹרִים, בְּאֵילוּ דַּרְגּוֹת. בְּלִי שֵׁם, בְּלִי רֶגַע-לְרֶגַע, בְּלִי שׁוּם דָּבָר שֶׁמְזַהֶּה.',
    ),
    h(
      'p',
      { class: 'parent-line' },
      'שׁוּם דָּבָר לֹא נִשְׁלָח לְשׁוּם מָקוֹם — הַקּוֹבֶץ יוֹרֵד יָשָׁר לַמָּכָשִׁיר, וְהַמִּשְׁפָּחָה מַחֲזִיקָה בוֹ.',
    ),
    h(
      'label',
      { class: 'research-consent-row', for: 'research-consent' },
      checkbox,
      h('span', {}, 'אֲנִי מְאַשֵּׁרֶת אֶת הַיְצוּא — סְפִירוֹת בִּלְבָד, וּשׁוּם דָּבָר אַחֵר.'),
    ),
    state,
    button,
  );
}
