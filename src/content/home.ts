/**
 * Wording for the public Home page. Edit the text here; the page picks it up. The contact details were supplied by the
 * Project Authority (24 Dec 2026). About Us and the Vision use the Project Authority's own text (24 Dec 2026) plus two short
 * sentences added at his request (GIFT City presence; students). The CEO message opens with his own paragraph; the rest is a draft for his approval.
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
    // The first paragraph is the Project Authority's own text (24 Dec 2026), unchanged. The rest was written for him
    // from what START already says about itself, and is for him to approve.
    message: [
      'Every individual possesses a unique combination of knowledge, experience, relationships, interests and abilities. You may already have capabilities that can open doors to professional and earning opportunities you have never considered before.',
      'START was created to help you discover those capabilities, build on them and have them recognised. In Know Yourself, you can tell us about your education, interests, strengths and goals at your own pace, so that we can help you find the learning and opportunities that fit you.',
      'Every participant receives one permanent professional identity and a Digital Skill Passport, with learning, practical training, assessment and certification in one place, so that your progress is verified and your path is clear: from potential to global professional excellence.',
      'I invite you to create your profile and begin your journey with us.',
    ],
  },
  contact: {
    heading: 'Contact Us',
    email: 'info@swetark.com',
    phone: '+916352730431',
    phoneDisplay: '+91 63527 30431',
    // Official pages supplied by the Project Authority (24 Dec 2026). WhatsApp and X: no links supplied, so not shown.
    social: [
      {
        id: 'linkedin',
        label: 'LinkedIn',
        url: 'https://www.linkedin.com/company/swetark-consultancy-services',
      },
      { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/swetark_group' },
      { id: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@teamswetark' },
    ],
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
