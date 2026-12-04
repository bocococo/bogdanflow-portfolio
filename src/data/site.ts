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
  client: string;
  design?: string;
  card: string;
  intro: string;
  body: { h: string; p: string[] }[];
  clips: number;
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
    client: 'Design and technology agency, Los Angeles',
    design: 'Vitali Zahharov',
    card: 'The agency site for a Los Angeles design and technology studio. Six awards, FWA of the Day among them.',
    intro:
      'MØDDEN is an independent design and technology agency in Los Angeles, founded in 2020. Their site had to prove on the first scroll that they sweat the details.',
    body: [
      {
        h: 'The brief',
        p: [
          'Vitali Zahharov designed a site built on complex layouts and sophisticated animation, all of it specified in the Figma file.',
          'My job was to get all of it into Webflow exactly as drawn, without sending a list of questions back.',
        ],
      },
      {
        h: 'The build',
        p: [
          'I built every page in Webflow and tuned the animations by hand until they matched the design, then kept polishing. In Vitali’s words, the result was “even better than the original design.”',
          'It went on to collect six awards, including FWA of the Day, CSSDA Site of the Day and an Awwwards Honorable Mention, and Webflow featured it on their own Instagram.',
        ],
      },
    ],
    clips: 4,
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
    client: 'Independent digital agency',
    design: 'Vitali Zahharov',
    card: 'An independent digital agency, live two weeks after the Figma handover. Two awards.',
    intro:
      'Muko is an independent digital agency. Their new site needed to look like the work they sell: modern, fast and confident on every screen.',
    body: [
      {
        h: 'The brief',
        p: [
          'Vitali Zahharov calls Muko one of his most sophisticated projects, shaped by a lot of collaboration with the client. By the time the Figma file was final, he knew exactly how every animation should behave.',
        ],
      },
      {
        h: 'The build',
        p: [
          'Two weeks after the handover, Vitali had a complete, clickable site in front of him. Every page was built in Webflow, with the animations matching what he had in mind.',
          'The site earned Special Kudos from CSS Design Awards and Site of the Day from CSS Winner.',
        ],
      },
    ],
    clips: 4,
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
    client: 'Product Design Lead, portfolio',
    design: 'Dima Plotnikov',
    card: 'The portfolio of a Product Design Lead with 13 years behind him. Four awards.',
    intro:
      'Dima Plotnikov is a Product Design Lead with more than 13 years in human-centred, data-driven design. His portfolio was his chance to design with emotion again.',
    body: [
      {
        h: 'The brief',
        p: [
          'Dima spends his working days on complex enterprise products, where function usually wins over looks. For his own site he went back to his visual roots, with modern, interactive design and animations that were hard to build.',
        ],
      },
      {
        h: 'The build',
        p: [
          'I implemented every page in Webflow, including the complex animations. We brainstormed ideas together along the way and worked through the hard parts until they held up.',
          'The finished portfolio picked up four awards: an Awwwards Honorable Mention, FWA of the Day, and Site of the Day from both Mindsparkle Mag and CSS Winner.',
        ],
      },
    ],
    clips: 4,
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
    client: 'Solar energy equipment, France',
    card: 'A solar energy company in France, with a savings calculator that does the selling.',
    intro:
      'Hélio Production wants to lead the solar equipment market in France. Their site has to explain a technical purchase clearly enough that people feel ready to make it.',
    body: [
      {
        h: 'The brief',
        p: [
          'Going solar is a big decision, and most visitors arrive with the same questions: what does it cost, what does it save, and how does installation work. The site needed to answer all three without a sales call.',
        ],
      },
      {
        h: 'The build',
        p: [
          'I built the site in Webflow around an interactive savings calculator. Visitors enter their location and energy use, and see what solar would save them.',
          'A blog covers the common questions about solar energy, how installation works and what the technology can do.',
        ],
      },
    ],
    clips: 4,
    awards: [],
  },
  {
    slug: 'agro-drony',
    no: '05',
    name: 'Agro Drony',
    domain: 'agro-drony.sk',
    url: 'https://www.agro-drony.sk/',
    year: '2023',
    client: 'Agricultural drone services, Slovakia',
    card: 'Agricultural drone services in Slovakia: crop monitoring, spraying and data, explained simply.',
    intro:
      'Agro Drony flies agricultural drones across Slovakia. They monitor crops, spray with precision and turn what the drones see into data farmers can act on.',
    body: [
      {
        h: 'The brief',
        p: [
          'Drone farming is new to most of the people who could use it. The site had to show what the service does and why it pays off, in language a farmer would use.',
        ],
      },
      {
        h: 'The build',
        p: [
          'I built the site in Webflow with a clear path through the three services: crop monitoring, spraying and data analysis.',
        ],
      },
    ],
    clips: 4,
    awards: [],
  },
  {
    slug: 'oggo',
    no: '06',
    name: 'OGGO',
    domain: 'oggo.ch',
    url: 'https://www.oggo.ch/',
    year: '2023',
    client: 'Business services platform, Switzerland',
    card: 'A Swiss platform that helps companies spend less on the services they rely on.',
    intro:
      'OGGO is a Swiss platform offering cost-effective business solutions. It helps companies optimise their processes and save money on essential services.',
    body: [
      {
        h: 'The brief',
        p: [
          'OGGO sells clarity: fewer costs and simpler processes. The site had to feel the same way, with a professional layout where a busy owner finds the right service in a few clicks.',
        ],
      },
      {
        h: 'The build',
        p: [
          'I built the site in Webflow with a clean, structured layout and navigation that stays out of the way.',
        ],
      },
    ],
    clips: 4,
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
