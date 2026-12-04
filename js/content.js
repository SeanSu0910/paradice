// Everything the presenters say on screen lives here. Edit text freely; keep the structure.
// stage = what the 3D baby looks like on that slide (see baby.js STAGES).
// rc = a line added to the Paradice receipt on that slide ([label, price] or [label, null, 'struck note']).

export const SLIDES = [
  // ---------- ACT 1 ----------
  { act: 'Act 1 · The blank canvas', stage: 'void', kind: 'title',
    title: 'Build-a-Baby',
    lead: 'Every baby starts as a blank canvas. In 2026, some parents can start filling it in.',
    sub: 'Designer babies in Oryx and Crake, and in the real world',
    cast: ['Sean', 'Amir', 'Matthew', 'Ylon'],
    notes: 'Sean. Ask for a show of hands: who would pick their future kid\'s eye colour if it were free? Remember the number; we come back to it.' },

  { act: 'Act 1 · The blank canvas', stage: 'egg',
    title: 'What is a designer baby?',
    lead: 'A child whose genes were chosen or changed before birth, not only to avoid disease but to pick traits.',
    cols: [['Choose', 'Make several embryos, read their DNA, and pick one. Nothing is changed. This is legal and for sale today.'],
           ['Change', 'Edit the DNA of an embryo directly. The edit passes to every future generation. Illegal in Canada.']],
    notes: 'Sean. Everything in this presentation is one of these two. Keep coming back to "choose" vs "change".' },

  { act: 'Act 1 · The blank canvas', stage: 'cells',
    title: 'Step 1: Make embryos in a lab',
    bullets: ['IVF: eggs are fertilized in a dish and grow for about five days',
              'The first IVF baby, Louise Brown, was born in 1978. People called it "unnatural"',
              'Ontario pays for one IVF cycle per person in their lifetime, but not genetic testing'],
    notes: 'Sean. Source for Ontario: ontario.ca/fertility. Point: the first step is already normal and partly public. The next steps are not covered.' },

  { act: 'Act 1 · The blank canvas', stage: 'lineup',
    title: 'Step 2: Read them, then pick one',
    bullets: ['<b>Single-gene tests</b> look for one known disease, like cystic fibrosis or Huntington\'s',
              '<b>Polygenic scores</b> add up thousands of tiny DNA differences to estimate odds of heart disease, height, even IQ',
              'They are odds, not promises: a "smart" embryo might mean a 60% chance of the top half at school'],
    notes: 'Amir. The 60% example is from bioethicist Henry Greely (The Guardian, 2017). Medical genetics groups say polygenic embryo scores are not ready (NPR, 2026).' },

  { act: 'Act 1 · The blank canvas', stage: 'helix',
    title: 'Step 3: Rewrite the code',
    bullets: ['CRISPR (2012) cuts DNA at an exact spot so it can be changed',
              'Edit an embryo and the change goes to every child that person ever has',
              'In Canada, the Assisted Human Reproduction Act (2004) makes it a crime: up to 10 years in prison or a $500,000 fine'],
    notes: 'Amir. Section 5(1)(f) of the AHR Act bans changes "capable of being transmitted to descendants". Penalty: section 60.' },

  { act: 'Act 1 · The blank canvas', stage: 'fetus',
    title: 'The menu is already real',
    bullets: ['<b>Orchid</b>: disease risks only',
              '<b>Herasight</b>: adds height, longevity and IQ',
              '<b>Nucleus</b>: adds eye colour, hair colour, acne and left-handedness',
              'Up to US$50,000, plus the cost of IVF'],
    quote: ['We help people have their best babies.', 'Nucleus Genomics CEO, NPR, May 2026'],
    rc: ['IVF cycle', 18000],
    notes: 'Amir. From here the receipt starts. Prices on the receipt are Paradice\'s (made up); the US$50,000 figure is real (NPR).' },

  // ---------- ACT 2 ----------
  { act: 'Act 2 · Building the baby', stage: 'healthy',
    title: 'Option 1: No inherited disease',
    bullets: ['The strongest case: families who have watched the same cancer hit generation after generation',
              'In 2025 the UK reported 8 healthy babies born with DNA from three people, to avoid a deadly mitochondrial disease',
              'Most people draw no line here. Should they?'],
    rc: ['Disease screening', 6000],
    notes: 'Amir. The Ezras (NPR, Sept 2026) carry an inherited colon-cancer gene. UK: mitochondrial donation, legal since 2015, results in NEJM July 2025.' },

  { act: 'Act 2 · Building the baby', stage: 'sex',
    title: 'Option 2: Pick the sex',
    bullets: ['The easiest thing to test for',
              'In Canada it is illegal unless it prevents a sex-linked disease',
              'Where it is allowed or ignored, whole countries can end up with far more boys than girls'],
    rc: ['Choose the sex', null, 'Banned in Canada'],
    notes: 'Matthew. AHR Act s.5(1)(e). Ball (Guardian, 2017) notes sex selection still happens in places with a strong preference for boys.' },

  { act: 'Act 2 · Building the baby', stage: 'looks',
    title: 'Option 3: Pick the looks',
    bullets: ['Eye colour and hair colour are already on the menu',
              'Nucleus advertised "best babies" across the New York subway',
              'Crake gave every Craker the same green eyes. Harmless choice, or first step?'],
    rc: ['Green eyes + hair colour', 8500],
    notes: 'Matthew. Ask the room: if this is harmless, why does it feel different from disease screening?' },

  { act: 'Act 2 · Building the baby', stage: 'brain',
    title: 'Option 4: Pick the brain',
    bullets: ['Companies already rank embryos by predicted IQ',
              'Genetics experts say the predictions are weak and could mislead parents',
              'A bioethicist warns of parents thinking: "We paid for you to be smart"'],
    rc: ['Predicted IQ ranking', 25000],
    notes: 'Matthew. James Tabery, Univ. of Utah (NPR, May 2026): an "illusion of control" that blames the child.' },

  { act: 'Act 2 · Building the baby', stage: 'edit',
    title: 'Option 5: Change, not choose',
    bullets: ['2018: He Jiankui edits twin girls to resist HIV, using forged ethics papers. He goes to prison for three years',
              'Sept 2026: Origin Genomics tests gene editors on donated embryos to prove it is safe',
              'Its CEO says not doing this research would be unethical'],
    rc: ['Gene edit (CRISPR)', null, 'Crime in Canada'],
    notes: 'Matthew. Nature (2019): other scientists knew about He\'s plan and stayed quiet. That links to Jimmy\'s father later.' },

  // ---------- ACT 3 ----------
  { act: 'Act 3 · Who decides "better"?', stage: 'ghosts',
    title: 'We have tried "better humans" before',
    bullets: ['1883: Francis Galton coins "eugenics", from the Greek for "good birth"',
              '1928 to 1972: Alberta\'s Eugenics Board sterilizes about 2,800 people it calls "unfit"',
              'Leilani Muir was sterilized after one IQ test. She sued Alberta and won in 1996'],
    notes: 'Ylon. Our research beyond class (The Canadian Encyclopedia; CBC). Indigenous women were overrepresented among those sterilized.' },

  { act: 'Act 3 · Who decides "better"?', stage: 'ghosts2',
    title: 'Now it is called a choice',
    bullets: ['"Liberal eugenics": no government forcing anyone, just parents choosing',
              'But choosing <i>for</i> one embryo means choosing <i>against</i> the others',
              'Denmark now ends over 95% of pregnancies where Down syndrome is found'],
    quote: ['We should direct our efforts toward making better societies rather than making better people.', 'Jan Grue, The Guardian, Oct 2026'],
    notes: 'Ylon. The grey babies around ours are the embryos we didn\'t pick. Grue is a disabled writer; he says he would still take a cure for himself.' },

  { act: 'Act 3 · Who decides "better"?', stage: 'price',
    title: 'Who gets the upgrade?',
    bullets: ['Ontario covers one IVF cycle, but not the genetic testing',
              'Screening can cost up to US$50,000 on top of IVF',
              'Bioethicists warn the health gap between rich and poor could widen, within and between countries'],
    notes: 'Ylon. In the novel this is the compounds vs the pleeblands. Ask: what happens when inequality becomes biological?' },

  // ---------- ACT 4 ----------
  { act: 'Act 4 · In the book, and everywhere else', stage: 'craker',
    title: 'Crake\'s catalogue: the Crakers',
    bullets: ['Every skin colour, green eyes, a citrus smell, leaves for food, purring to heal (Ch. 1, 7)',
              'No jealousy, no heartbreak: mating once every three years (Blue)',
              'Crake doesn\'t just choose traits. He deletes the ones he decides are flaws'],
    quote: ['Hierarchy could not exist among them, because they lacked the neural complexes that would have created it.', 'Oryx and Crake, "Purring" (Ch. 7)'],
    rc: ['Craker upgrade: no jealousy', null, 'Everything has a price'],
    notes: 'Sean. If everyone has finished the book: Crake presents the Crakers as models of what families could choose for their children. Paradice is a designer-baby showroom.' },

  { act: 'Act 4 · In the book, and everywhere else', stage: 'craker2',
    title: 'Practice on animals first',
    bullets: ['<b>Pigoons</b> grow human organs; <b>rakunks</b> are a hobby splice; <b>NooSkins</b> grow new skin for rich customers',
              'Real life: a gene-edited pig kidney kept Tim Andrews off dialysis for 271 days (2025)',
              'The novel\'s pattern: animals first, then people. Real science is on the same path'],
    notes: 'Amir. NooSkins is the key: enhancement for profit, not medicine. Same move as screening for height.' },

  { act: 'Act 4 · In the book, and everywhere else', stage: 'craker2',
    title: 'The people who go along',
    bullets: ['Sharon calls the work wrong and leaves. Jimmy\'s father keeps building',
              'Scientists knew about He Jiankui\'s plan and stayed quiet',
              'Designer babies need parents, clinics and investors who all say yes'],
    quote: ['Silence can often be a form of complicity.', 'Jonathan Kimmelman, bioethicist, Nature, 2019'],
    notes: 'Matthew. Ask: would you quit Jimmy\'s dad\'s job if it paid for your house?' },

  { act: 'Act 4 · In the book, and everywhere else', stage: 'tarkan',
    title: '10 Minutes 38 Seconds in This Strange World',
    bullets: ['A doctor tells Leila\'s father that her brother Tarkan "is not normal" (p. 82)',
              'Baba sees Tarkan as God\'s punishment. Leila insists he "understands everything"',
              'Her parents name her Afife Kamile, "virtuous" and "perfect". She becomes her own person anyway'],
    notes: 'Sean and Amir (Shafak, Viking 2019). Screening would likely have meant no Tarkan. What would Leila\'s life have lost?' },

  { act: 'Act 4 · In the book, and everywhere else', stage: 'tarkan',
    title: 'Ragged Company',
    bullets: ['Four homeless friends win $13.5 million but cannot claim it without ID',
              'Society decides who counts, the same way Paradice decides which genes count',
              'Their real worth is the chosen family they build'],
    notes: 'Matthew and Ylon: add your page-numbered quote here (Wagamese, 2008).' },

  { act: 'Act 4 · In the book, and everywhere else', stage: 'tarkan',
    title: 'The same warning, other stories',
    bullets: ['<b>Brave New World</b> (1932): babies grown in a hatchery and sorted into castes',
              '<b>Gattaca</b> (1997): your genes decide your job. The industry now talks about a "Gattaca stack"',
              '<b>Frankenstein</b>: a creator who never thinks about what he owes his creation',
              '<b>Never Let Me Go</b>: children raised as organ donors, like the pigoons',
              '<b>Sartre</b>: we exist first, then choose who we are. A designed child gets chosen first'],
    notes: 'Ylon. Hamlet link if there is time: "What a piece of work is a man!" (II.ii).' },

  { act: 'The receipt', stage: 'pod', kind: 'receipt',
    title: 'Your baby is ready.',
    lead: 'Disease screened. Sex chosen where the law allows. Green eyes. Ranked for IQ. Edited where nobody is watching.',
    sub: 'Is a child still a gift if you ordered it?',
    notes: 'Sean. Pause on the total. Then: "Now it is your turn." Move to the discussion.' },

  // ---------- DISCUSSION ----------
  { act: 'Discussion', mode: 'join', stage: 'pod',
    title: 'Grab your phone',
    notes: 'Wait until most of the class has joined (the counter goes up). Nobody signs in and answers are anonymous.' },

  { act: 'Discussion', mode: 'line', stage: 'pod',
    title: 'Where is your line?',
    lead: 'For each one: allow it or ban it?',
    notes: 'Give 60 seconds. Then read the result: where does the class draw the line? Ask someone who allowed eye colour and someone who banned it to explain.' },

  { act: 'Discussion', mode: 'dq', stage: 'pod', i: 0 },
  { act: 'Discussion', mode: 'dq', stage: 'ghosts2', i: 1 },
  { act: 'Discussion', mode: 'dq', stage: 'price', i: 2 },
  { act: 'Discussion', mode: 'dq', stage: 'tarkan', i: 3 },
  { act: 'Discussion', mode: 'dq', stage: 'craker', i: 4 },
  { act: 'Discussion', mode: 'dq', stage: 'pod', i: 5 },

  { act: 'Discussion', mode: 'cloud', stage: 'pod',
    title: 'In one word: what is Atwood warning us about?',
    notes: 'Let the cloud fill, then read the biggest words aloud. Thank the class.' },

  { act: 'Sources', mode: 'src', stage: 'void', title: 'Sources' }
];

export const LINE = [
  'Screen out a deadly childhood disease',
  'Screen out a higher cancer risk later in life',
  'Swap faulty mitochondria (DNA from three people)',
  'Edit an embryo to remove a disease',
  'Choose the sex',
  'Choose eye or hair colour',
  'Choose height',
  'Choose the highest predicted IQ'
];

// Debate questions: opinions, not book knowledge. a = left pole, b = right pole.
export const DQ = [
  { q: 'Should parents be allowed to choose traits that have nothing to do with health, like eye colour or height?',
    a: 'Never', b: 'Their choice',
    push: 'Parents already pay for tutors, braces and private schools. Why are genes different?',
    notes: 'Their choice: freedom; parents already give kids every edge. Never: it turns kids into products; the line keeps moving (disease → eyes → IQ).' },
  { q: 'Is picking embryos just eugenics with better marketing?',
    a: 'Totally different', b: 'Same thing',
    push: 'If millions of parents freely make the same choice, is the result any different from a government forcing it?',
    notes: 'Same: choosing for means choosing against; Alberta\'s board also said it was making people better. Different: nobody is forced; it is a family\'s private choice.' },
  { q: 'If designer babies become normal, will society become more equal or less equal?',
    a: 'Less equal', b: 'More equal',
    push: 'Should OHIP pay for embryo screening so everyone gets it?',
    notes: 'Less: US$50,000 plus IVF; a biological compound/pleebland gap. More: genetic luck is the most unfair lottery there is; public funding could even it out.' },
  { q: 'Does a world with fewer disabilities lose something, or only gain?',
    a: 'Only gains', b: 'Loses something real',
    push: 'Is curing someone who exists different from preventing someone from being born?',
    notes: 'Gains: suffering is real; Grue would take a cure. Loses: Tarkan shaped Leila\'s whole life; Grue: better societies, not better people; Denmark 95%.' },
  { q: 'Is Crake\'s Paradice just today\'s embryo screening taken to its logical end?',
    a: 'Totally different', b: 'Same road, further along',
    push: 'Where on today\'s menu would Crake say: "you\'re already doing what I did"?',
    notes: 'Same road: both decide which traits are flaws; Paradice was a showroom for parents. Different: Crake edits a whole species and deletes emotions; parents pick one child from their own embryos.' },
  { q: 'If your traits had been picked before you were born, would you still be free to become who you want?',
    a: 'Not free', b: 'Still free',
    push: 'Would you want to know which of your traits were picked?',
    notes: 'Not free: Sartre, essence chosen first; "we paid for you to be smart". Still free: predictions are weak, genes are not destiny; Leila became herself despite a "perfect" name.' }
];

export const SOURCES = [
  ['Atwood, Oryx and Crake (2003)'],
  ['Shafak, 10 Minutes 38 Seconds in This Strange World (Viking, 2019)'],
  ['Wagamese, Ragged Company (Doubleday Canada, 2008)'],
  ['NPR: These companies help parents try to pick their babies\' traits (May 2026)', 'https://www.npr.org/2026/05/06/nx-s1-5704317/genetic-embryo-screening'],
  ['NPR: Origin Genomics and gene-edited embryos (Sept 2026)', 'https://www.npr.org/2026/09/29/nx-s1-5950439/embryo-gene-editing-babies-biotech'],
  ['The Guardian: Would you pay to have the "best baby"? (Oct 2026)', 'https://www.theguardian.com/news/ng-interactive/2026/oct/27/would-you-pay-to-have-the-best-baby-liberal-eugenics-and-the-troubling-quest-for-human-perfection'],
  ['The Guardian: Designer babies, an ethical horror waiting to happen? (2017)', 'https://www.theguardian.com/science/2017/jan/08/designer-babies-ethical-horror-waiting-to-happen'],
  ['Nature: What\'s next for CRISPR babies? (2019); Call to safeguard CRISPR babies (2022)'],
  ['Harvard Medical School: pig kidney to human kidney (Sept 2026)', 'https://hms.harvard.edu/news/patient-who-received-pig-kidney-becomes-first-progress-human-kidney-transplant'],
  ['Assisted Human Reproduction Act, S.C. 2004, c. 2, s. 5 and s. 60', 'https://laws-lois.justice.gc.ca/eng/acts/a-13.4/section-5.html'],
  ['Government of Ontario: Get fertility treatments', 'https://www.ontario.ca/page/get-fertility-treatments'],
  ['Newcastle University: Eight babies born after mitochondrial donation (July 2025)', 'https://www.ncl.ac.uk/press/articles/archive/2025/07/mitochondrialdonationtreatment/'],
  ['The Canadian Encyclopedia: Eugenics, Keeping Canada Sane', 'https://www.thecanadianencyclopedia.ca/article/eugenics-keeping-canada-sane-feature/'],
  ['CBC News: Alberta\'s sex sterilizations re-examined', 'https://www.cbc.ca/news/canada/edmonton/alberta-s-sex-sterilizations-re-examined-1.871749']
];
