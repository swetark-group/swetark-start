/**
 * Wording for the public Home page. Edit the text here; the page picks it up. The contact details were supplied by the
 * Project Authority (24 Dec 2026). The About Us and CEO message are DRAFTS written from what START already says about
 * itself, for the Project Authority to correct and approve; they contain no figures, awards or claims about the Group.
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
    intro: 'Swetark Group, from GIFT City, Gujarat',
    paragraphs: [
      'Swetark Group works from GIFT City, Gujarat, through an international office, Swetark Global Wealth (IFSC) Private Limited, and a domestic office in India, Swetark Consultancy Services.',
      'START, short for Swetark Talent Advancement, Recruitment & Transformation, is the Group’s talent platform. It gives every participant one permanent professional identity and a Digital Skill Passport, and brings together learning, practical training, assessment and certification.',
      'Participants can also tell us about their education, interests, strengths and goals in Know Yourself, so that Swetark can, over time, suggest the learning and opportunities that fit them. Progress is verified and recorded, with privacy and audit controls built in.',
    ],
  },
  ceo: {
    heading: 'Message from the CEO',
    name: 'Swetang Pandya',
    title: 'Chairman and Group CEO, Swetark Group',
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
