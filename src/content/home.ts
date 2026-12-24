/**
 * Wording for the public Home page. Edit the text here; the page picks it up. The contact details were supplied by the
 * Project Authority (24 Dec 2026). About Us and the Vision use the Project Authority's own text (24 Dec 2026) plus two short
 * sentences added at his request (GIFT City presence; students). The CEO message is still a DRAFT for approval.
 */
export const HOME = {
  hero: {
    headline: 'From Potential to Global Professional Excellence.',
    sub: 'START is Swetark Group’s talent platform: discover your professional potential, build skills that are verified, and move towards the opportunities that suit you.',
  },
  features: [
    {
      icon: 'identity',
      title: 'One professional identity',
      text: 'A permanent participant ID and Digital Skill Passport that stay with you across every programme and organisation.',
    },
    {
      icon: 'learning',
      title: 'Learn, train, certify',
      text: 'Courses, practical training, assessments and certificates in one place.',
    },
    {
      icon: 'progress',
      title: 'Verified progress',
      text: 'Your skills and results are checked and recorded, so what you show is what you can do.',
    },
    {
      icon: 'privacy',
      title: 'Private and governed',
      text: 'Access is controlled and every administrative action is recorded in an audit trail.',
    },
  ],
  about: {
    heading: 'About Us',
    intro: 'Swetark Group',
    // The first, second and fourth paragraphs are the Project Authority's own text (24 Dec 2026), unchanged.
    paragraphs: [
      'At Swetark Group, we are a dynamic consortium of Chartered Accountants, Company Secretaries, lawyers, MBAs, and seasoned finance professionals—each bringing specialized expertise and years of hands-on experience. Founded and actively managed by this multidisciplinary team, Swetark was built with one clear vision: to offer comprehensive, end-to-end business solutions under one roof.',
      'What sets us apart is our owner’s mindset—a shared approach that drives accountability, innovation, and long-term value creation for our clients. Our leadership team draws from diverse industry backgrounds, ensuring we understand the complexities of modern finance, compliance, and strategy from every angle.',
      'We have a strong presence in GIFT City, Gandhinagar, through our International Office and our Domestic Office, which lets us serve clients in India and across borders.',
      'Whether you’re a startup, SME, or enterprise, Swetark is your trusted partner in navigating business challenges with insight, integrity, and impact.',
    ],
  },
  vision: {
    heading: 'Our Vision',
    intro: 'For START and its students',
    text: 'To become the world’s most trusted and integrated financial ecosystem, enabling individuals, businesses, and institutions to achieve sustainable prosperity. We are committed to delivering seamless, expert-led financial solutions that transcend borders—empowering our clients to grow, adapt, and thrive across global markets and diverse industries.',
    students:
      'This vision is also for students and young professionals. Through START and our base in GIFT City, we help them learn from practising experts and grow into global careers, from potential to global professional excellence.',
  },
  ceo: {
    heading: 'Message from the CEO',
    name: 'CA Swetang Pandya',
    title: 'Executive Chairman & Group CEO',
    initials: 'SP',
    message: [
      'Every person carries more potential than a CV can show. START was created so that potential can be discovered, developed and recognised.',
      'Our aim is simple: to give each participant a clear starting point, an honest record of what they can do, and a path towards professional and earning opportunities.',
      'I invite you to create your profile, complete Know Yourself at your own pace, and begin your journey with us.',
    ],
  },
  contact: {
    heading: 'Contact Us',
    email: 'info@swetark.com',
    phone: '+916352730431',
    phoneDisplay: '+91 63527 30431',
    offices: [
      {
        label: 'International Office (GIFT CITY)',
        name: 'Swetark Global Wealth (IFSC) Private Limited',
        lines: [
          'Office No. 1624-25, Hiranandani Signature Building,',
          'GIFT SEZ, GIFT City, Gandhinagar,',
          'GJ IN - 382355',
        ],
      },
      {
        label: 'Domestic Office (India)',
        name: 'Swetark Consultancy Services',
        lines: ['1508-12, Xchange plaza, Zone-5,', 'GIFT CITY, GUJARAT - 382050'],
      },
    ],
  },
} as const
