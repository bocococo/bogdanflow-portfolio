/* All site content lives here. Edit this file to change copy, projects, awards or testimonials. */

export const site = {
  name: 'Bogdan Flow',
  role: 'Senior Webflow & vibe-code developer',
  email: 'bogdanflow02@gmail.com',
  telegram: { handle: '@bogdan2806', url: 'https://t.me/bogdan2806' },
  /* placeholders: replace with the real number and links */
  phone: { label: '+387 00 000 000', url: '' },
  whatsapp: { label: 'WhatsApp', url: '' },
  location: 'Bosnia and Herzegovina',
  description:
    'Senior web developer with 10+ years and 200+ clients. Websites in Webflow, apps and custom builds in code with Claude, and design when a project needs it. 12 awards across Awwwards, FWA and CSS Design Awards.',
};

export type Award = { org: string; title: string; url: string };

export type Project = {
  slug: string;
  no: string;
  name: string;
  domain: string;
  url: string;
  year: string;
  /* a word or two for the card, under the media beside the year: what kind of business the site is for */
  sector: string;
  client: string;
  location?: string;
  design?: string;
  /* a short line for the card and the page description */
  card: string;
  /* the headline under the name in the project panel; written for search as much as for people */
  title: string;
  lead: string;
  sections: { h: string; p: string[]; points?: string[] }[];
  services: string[];
  /* one caption per screen recording: the card clip first, then 01, 02… */
  shots: string[];
  awards: Award[];
  testimonial?: string;
};

export const projects: Project[] = [
  {
    slug: 'modden',
    no: '01',
    name: 'MØDDEN',
    domain: 'modden.co',
    url: 'https://www.modden.co/',
    year: '2024',
    sector: 'Design agency',
    client: 'Design and technology agency',
    location: 'Los Angeles, USA',
    design: 'Vitali Zahharov',
    card: 'The agency site for a Los Angeles design and technology studio. Six awards, FWA of the Day among them.',
    title: 'An award-winning Webflow website for a Los Angeles design agency.',
    lead: 'MØDDEN is an independent design and technology studio in Los Angeles, working across digital products: how they work, communicate, look and feel. I developed their agency website in Webflow from Vitali Zahharov’s Figma design, pixel for pixel, with every animation built and tuned by hand.',
    sections: [
      {
        h: 'The challenge',
        p: [
          'An agency that sells attention to detail can’t have a website that loses it. The design rests on a liquid wordmark that breaks apart and re-forms, a work index that previews each project under the cursor, and bold sections in lilac, green and violet, all specified down to the timing in Figma.',
          'The brief was simple and strict: build it exactly as drawn, without sending a list of questions back to the designer.',
        ],
      },
      {
        h: 'What I built',
        p: ['A custom Webflow build with clean, readable classes and the work list in the CMS, so the studio adds new projects without touching the layout.'],
        points: [
          'The animated MØDDEN wordmark, on load and on scroll',
          'A ribbon of project images under the studio introduction',
          'A selected-work index with image previews that follow the cursor',
          'Colour-blocked contact and closing sections with large editorial type',
          'A responsive layout, tuned for every breakpoint from large desktop to phone',
        ],
      },
      {
        h: 'The result',
        p: [
          'Vitali called the finished site “even better than the original design.” It won six awards, including FWA of the Day, CSS Design Awards Site of the Day and an Awwwards Honorable Mention, and Webflow shared it on its own Instagram.',
        ],
      },
    ],
    services: ['Webflow development', 'Figma to Webflow', 'Interactions and animation', 'CMS'],
    shots: [
      'Home page: the MØDDEN wordmark and the studio introduction',
      'The wordmark melting and re-forming as the page scrolls',
      'Selected work: each project previews under the cursor',
      'From the contact page back to the home page',
      'The closing line, “That’s the (whole) point of collaboration”, and the footer',
    ],
    awards: [
      { org: 'Webflow', title: 'Featured on Instagram', url: 'https://www.instagram.com/p/C8uia9Tq-xo/' },
      { org: 'CSS Design Awards', title: 'Site of the Day', url: 'https://www.cssdesignawards.com/sites/m-dden/45352/' },
      { org: 'FWA', title: 'FWA of the Day', url: 'https://thefwa.com/cases/modden' },
      { org: 'Awwwards', title: 'Honorable Mention', url: 'https://www.awwwards.com/sites/modden' },
      { org: 'CSS Winner', title: 'Site of the Day', url: 'https://www.csswinner.com/details/mdden/17917' },
      { org: 'Mindsparkle Mag', title: 'Site of the Day', url: 'https://mindsparklemag.com/website/modden/' },
    ],
    testimonial: 'modden',
  },
  {
    slug: 'muko',
    no: '02',
    name: 'Muko',
    domain: 'muko.agency',
    url: 'https://www.muko.agency/',
    year: '2024',
    sector: 'Digital agency',
    client: 'Independent digital agency',
    design: 'Vitali Zahharov',
    card: 'An independent digital agency, live two weeks after the Figma handover. Two awards.',
    title: 'A Webflow website for an independent digital agency, clickable two weeks after the Figma handover.',
    lead: 'Muko is an independent digital agency working with modern brands. Their website had to look like the work they sell: bold, editorial and fast on every screen. I built it in Webflow from Vitali Zahharov’s Figma file, and two weeks after the handover he was clicking through the finished site.',
    sections: [
      {
        h: 'The challenge',
        p: [
          'Vitali calls Muko one of his most sophisticated projects, shaped by a long collaboration with the client. The design leans on full-screen photography, a MUKO logotype that splits around a portrait, and a mode that turns the whole site into a colour negative, with every transition planned before development began.',
        ],
      },
      {
        h: 'What I built',
        p: ['Every page in Webflow, with the interactions matching the prototype and the projects, services and news running from the CMS.'],
        points: [
          'A logotype that splits apart around the hero portrait',
          'A toggle that flips the whole site into a colour negative',
          'A project index where client names slide over full-bleed photography',
          'Project previews that open in a pop-up, without leaving the page',
          'News and service pages managed in the CMS',
        ],
      },
      {
        h: 'The result',
        p: [
          'The site earned Special Kudos from CSS Design Awards and Site of the Day from CSS Winner. In Vitali’s words: “The animations were exactly what I envisioned.”',
        ],
      },
    ],
    services: ['Webflow development', 'Figma to Webflow', 'Interactions and animation', 'CMS'],
    shots: [
      'Hero: the MUKO logotype splits across a close-up portrait',
      'The colour-negative mode turns MUKO into OKUM',
      'The intro: four letters move to the corners over a gradient',
      'The project index and the copywriting service page',
      'Client names over full-bleed photos, then a project preview',
      'News with photography, and the start-a-project footer',
      'The news page in the colour-negative mode',
    ],
    awards: [
      { org: 'CSS Design Awards', title: 'Special Kudos', url: 'https://www.cssdesignawards.com/sites/muko/46010/' },
      { org: 'CSS Winner', title: 'Site of the Day', url: 'https://www.csswinner.com/details/muko/18175' },
    ],
    testimonial: 'muko',
  },
  {
    slug: 'dima-plotnikov',
    no: '03',
    name: 'Dima Plotnikov',
    domain: 'dima-plotnikov.com',
    url: 'https://www.dima-plotnikov.com/',
    year: '2024',
    sector: 'Portfolio',
    client: 'Product Design Lead, personal portfolio',
    design: 'Dima Plotnikov',
    card: 'The portfolio of a Product Design Lead with 13 years behind him. Four awards.',
    title: 'An award-winning Webflow portfolio for a Product Design Lead.',
    lead: 'Dima Plotnikov is a Product Design Lead with more than 13 years in human-centred, data-driven design for enterprise products. His portfolio was his chance to design with emotion again, so I built it in Webflow with oversized serif type, floating case-study cards and motion on every scroll.',
    sections: [
      {
        h: 'The challenge',
        p: [
          'Dima spends his working days on complex enterprise software, where function usually wins over looks. For his own site he went back to his visual roots: a dark, cinematic layout with animations that were genuinely hard to build.',
        ],
      },
      {
        h: 'What I built',
        p: ['Every page in Webflow, from the home page to the case studies, talks and about page. We brainstormed along the way and worked through the hard parts until they held up.'],
        points: [
          'Giant serif type that moves across the screen as you scroll',
          'Case-study cards that float and tilt over the type',
          'Long-form case studies with the challenge, the process and the results',
          'An about page with services, certifications and clients',
          'A publications page for talks and articles on design',
        ],
      },
      {
        h: 'The result',
        p: [
          'Four awards: an Awwwards Honorable Mention, FWA of the Day, and Site of the Day from both Mindsparkle Mag and CSS Winner. Dima calls it “a website that exceeded expectations.”',
        ],
      },
    ],
    services: ['Webflow development', 'Interactions and animation', 'Creative development'],
    shots: [
      'Home page: case-study cards float over oversized serif type',
      'The intro wipe and the D. Pk monogram',
      'Selected work moving across the giant headline',
      'Case study: a digital asset platform, with its results',
      'About: the introduction and what Dima does',
      'Publications: talks and articles on design systems',
      'Services, certifications and a portrait',
      'Case study: page layouts for an enterprise software site, then “The End”',
    ],
    awards: [
      { org: 'Awwwards', title: 'Honorable Mention', url: 'https://www.awwwards.com/sites/dima-plotnikov-design-lead-portfolio' },
      { org: 'FWA', title: 'FWA of the Day', url: 'https://thefwa.com/cases/dima-plotnikov-design-lead-portfolio' },
      { org: 'Mindsparkle Mag', title: 'Site of the Day', url: 'https://mindsparklemag.com/website/dima-plotnikov-portfolio/' },
      { org: 'CSS Winner', title: 'Site of the Day', url: 'https://www.csswinner.com/details/dima-plotnikov-design-portfolio/18202' },
    ],
    testimonial: 'dima',
  },
  {
    slug: 'helio-production',
    no: '04',
    name: 'Hélio Production',
    domain: 'helioproduction.fr',
    url: 'https://www.helioproduction.fr/',
    year: '2023',
    sector: 'Solar energy',
    client: 'Solar panels, solar carports and heat pumps',
    location: 'South of France',
    card: 'A solar energy company in France, with a savings calculator that does the selling.',
    title: 'A Webflow website for a French solar energy company, built around a free savings simulator.',
    lead: 'Hélio Production installs solar panels, solar carports and heat pumps for homes and businesses in the south of France. I built their website in Webflow, in French, so that a technical purchase reads as a clear decision: what it costs, what it saves, and what happens next.',
    sections: [
      {
        h: 'The challenge',
        p: [
          'Going solar is a big decision, and visitors arrive with the same three questions: what does it cost, how much will it save, and how does installation work. The site had to answer all three clearly enough that people ask for a quote without needing a sales call first.',
        ],
      },
      {
        h: 'What I built',
        p: ['A Webflow site built around a free solar profitability study: a step-by-step simulator that turns a visitor’s situation into yearly production, savings and payback time.'],
        points: [
          'A multi-step solar simulator with production, savings and payback',
          'An interactive diagram of how a photovoltaic installation works, step by step',
          'Product pages for solar panels, carports and heat pumps',
          'Client installations and Google reviews from the CMS',
          'Contact forms that sort every request by product',
          'A blog with answers to the common questions about solar energy',
        ],
      },
      {
        h: 'The result',
        p: [
          'A site that does the first part of the selling. By the time someone fills in the form, they already know what solar would save them and how the installation will go.',
        ],
      },
    ],
    services: ['Webflow development', 'Calculator and forms', 'CMS', 'Interactions'],
    shots: [
      'Home page: “L’excellence de l’énergie solaire”',
      'Energy independence in five steps, and how solar panels work',
      'Company values, Google reviews and missions',
      'Client installations from the projects CMS',
      'Interactive diagram: from sunlight to selling the surplus to EDF',
      'The heat pump page, with its benefits and features',
      'A contact form that sorts requests by product',
      'The free solar study, with savings and payback time',
    ],
    awards: [],
  },
  {
    slug: 'agro-drony',
    no: '05',
    name: 'Agro Drony',
    domain: 'agro-drony.sk',
    url: 'https://www.agro-drony.sk/',
    year: '2023',
    sector: 'Agriculture',
    client: 'Agricultural drones and drone services',
    location: 'Slovakia',
    card: 'Agricultural drone services in Slovakia: crop monitoring, spraying and data, explained simply.',
    title: 'A Webflow website and drone catalogue for an agricultural drone company in Slovakia.',
    lead: 'Agro Drony brings drones to Slovak farms: precision spraying, spreading, crop monitoring and the data behind it, along with the DJI agricultural drones themselves. I built their website in Webflow, in Slovak, with illustrated scenes, clear service pages and a product catalogue with prices and specifications.',
    sections: [
      {
        h: 'The challenge',
        p: [
          'Drone farming is new to most of the people who could use it. The site had to explain what the service does and why it pays off, in the language a farmer would use, and sell the drones to farms that want to fly their own.',
        ],
      },
      {
        h: 'What I built',
        p: ['A Webflow site with two paths through it: book the service, or buy the drone.'],
        points: [
          'Illustrated hero scenes with a drone flying over the field',
          'Service pages for precision spraying, spreading and digital agriculture',
          'A drone range: DJI Agras T30, Agras T10 and Mavic 3 Multispectral',
          'Product pages with price, specifications and what comes in the box',
          'A responsive layout that works as well on a phone as on a desktop',
        ],
      },
      {
        h: 'The result',
        p: [
          'One site that does two jobs: it explains a new service to farmers in plain words, and it sells the equipment, with a clear way to ask for a quote or order a drone.',
        ],
      },
    ],
    services: ['Webflow development', 'Product catalogue', 'CMS', 'Interactions'],
    shots: [
      'Home page: “Inovatívnosť a efektivita”, with an illustrated drone scene',
      'The hero animation: a drone flies over the field',
      'The drone range: DJI Agras T30, Mavic 3 Multispectral and Agras T10',
      'Services: precision spraying and spreading',
      'Product page for the DJI Agras T10',
      'Features, reliability and digital agriculture',
      'The catalogue, and a product page with price and box contents',
      'Certification, partnerships and drones at work',
    ],
    awards: [],
  },
  {
    slug: 'oggo',
    no: '06',
    name: 'OGGO',
    domain: 'oggo.ch',
    url: 'https://www.oggo.ch/',
    year: '2023',
    sector: 'IT services',
    client: 'IT services for businesses on Mac',
    location: 'Geneva, Switzerland',
    card: 'A Geneva IT company for businesses that work on Mac, with services found in a few clicks.',
    title: 'A Webflow website for a Geneva IT company that looks after businesses working on Apple.',
    lead: 'OGGO is a Geneva IT company for businesses that work on Mac: consulting, certified Apple support, networks, deployment and maintenance, all aimed at saving time and money on the services a company relies on. I built their website in Webflow, in French, with a clean layout where a busy owner finds the right service in a few clicks.',
    sections: [
      {
        h: 'The challenge',
        p: [
          'IT support is hard to sell on a page: the services are technical and the buyer is busy. OGGO needed a site that feels as simple and polished as the Apple products they support, and that turns a visit into a booked meeting.',
        ],
      },
      {
        h: 'What I built',
        p: ['A Webflow site with a structured service menu, navigation that stays out of the way and a way to get in touch on every page.'],
        points: [
          'Service pages for IT management, business solutions and support',
          'A team page with a Memoji portrait of every technician',
          'Partner logos and case studies from the CMS',
          'A contact page with a map, opening hours and a meeting button',
          'A playful 404 page on a classic Macintosh',
          'Legal pages with a table of contents that follows the reader',
        ],
      },
      {
        h: 'The result',
        p: [
          'A calm, Apple-like site that explains a technical service in plain French and gives every visitor a short path to a meeting.',
        ],
      },
    ],
    services: ['Webflow development', 'CMS', 'Interactions'],
    shots: [
      'Home page: complete IT for professionals who love working on Mac',
      'The introduction, with the menu opening over it',
      'The team, each technician with their own Memoji',
      'The 404 page, on a classic Macintosh',
      'Partners, case studies and the footer',
      'The contact page with a map, and help for private customers',
      'Legal pages with a table of contents that follows the reader',
      'Services: IT management and business solutions',
    ],
    awards: [],
  },
];

export const testimonials: Record<string, { who: string; role: string; project: string; slug: string; photo: string; quote: string[] }> = {
  modden: {
    who: 'Vitali Zahharov',
    role: 'Designer, MØDDEN',
    project: 'MØDDEN',
    slug: 'modden',
    photo: '/media/people/modden.webp',
    quote: [
      'Bogdan is an exceptional developer, delivering exactly what was needed and exceeding expectations. He effortlessly transferred complex designs into a live website without any additional questions.',
      'Everything was incredibly smooth and polished, even better than the original design.',
    ],
  },
  muko: {
    who: 'Vitali Zahharov',
    role: 'Designer, Muko',
    project: 'Muko',
    slug: 'muko',
    photo: '/media/people/muko.webp',
    quote: [
      'The animations were exactly what I envisioned, and within just two weeks of handing over the Figma file, I saw an amazing, clickable result.',
      "I highly recommend working with Bogdan. He's an amazing and fast developer!",
    ],
  },
  dima: {
    who: 'Dima Plotnikov',
    role: 'Product Design Lead',
    project: 'Dima Plotnikov',
    slug: 'dima-plotnikov',
    photo: '/media/people/dima.webp',
    quote: [
      'His exceptional attention to detail and dedication to achieving high quality resulted in a website that exceeded expectations and has won multiple awards recently.',
      'I would be thrilled to work on more projects with Bogdan.',
    ],
  },
};

export const allAwards = projects.flatMap((p) => p.awards.map((a) => ({ ...a, project: p.name, slug: p.slug })));

export const process = [
  { n: '01', t: 'Read', d: 'I study the design or the brief until I can see how it should work. Questions come up now, not in week three.' },
  { n: '02', t: 'Build', d: 'Clean structure, classes your team can read, and a CMS wherever content repeats.' },
  { n: '03', t: 'Animate', d: 'Interactions and scroll motion tuned by hand until the site feels like the prototype, or better.' },
  { n: '04', t: 'Hand over', d: 'Responsive, fast and checked on every breakpoint. You get a site you can run without me.' },
];

export const stack = [
  { k: 'WF', t: 'Webflow.', d: 'Layout, CMS, interactions and e-commerce. Where most of my projects live.' },
  { k: 'JS', t: 'Claude Code.', d: 'HTML, CSS and JavaScript for everything Webflow can’t do on its own.' },
  { k: 'XN', t: 'Custom code.', d: 'Back-ends and logic when a site grows into a web app.' },
  { k: '3D', t: 'Xano.', d: 'Interactive 3D, placed inside the page and kept fast.' },
  { k: 'AI', t: 'Spline.', d: 'Astro and AI-assisted builds for sites that need no CMS. This one runs on zero animation libraries.' },
];
