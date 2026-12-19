export type PortraitReaction =
  | 'stars'
  | 'wink'
  | 'smug'
  | 'laugh'
  | 'tongue'
  | 'sunglasses';

export interface SocialLinkItem {
  number: string;
  id: 'behance' | 'instagram' | 'github' | 'youtube' | 'x' | 'linkedin';
  name: string;
  shortLabel: string;
  handle: string;
  cta: string;
  tagline: string;
  url: string;
  accent: string;
  accentRgb: string;
  reaction: PortraitReaction;
  // Center-anchored orbital position (% inside centered stage)
  stagePosClass: string;
  // Normalized anchor [x, y] in stage (0..100) for SVG energy tether
  anchor: [number, number];
  restRotate: number;
  floatY: number;
  floatDuration: number;
  floatDelay: number;
  parallaxDepth: number;
}

export const SOCIAL_LINKS: SocialLinkItem[] = [
  {
    number: '01',
    id: 'behance',
    name: 'Behance',
    shortLabel: 'Behance',
    handle: 'be.net/luscabatistaz',
    cta: 'View Portfolio',
    tagline: 'Case studies & visual direction',
    url: 'https://www.behance.net/luscabatistaz',
    accent: '#3B82F6',
    accentRgb: '59, 130, 246',
    reaction: 'stars',
    stagePosClass: 'md:left-[3%] lg:left-[6%] xl:left-[8%] md:top-[32%]',
    anchor: [18, 36],
    restRotate: -3,
    floatY: 11,
    floatDuration: 5.4,
    floatDelay: 0,
    parallaxDepth: 22,
  },
  {
    number: '02',
    id: 'instagram',
    name: 'Instagram',
    shortLabel: 'Instagram',
    handle: '@luscabatistaz',
    cta: 'Follow Drops',
    tagline: 'Daily Photoshop & 3D craft',
    url: 'https://www.instagram.com/luscabatistaz/',
    accent: '#FB7185',
    accentRgb: '251, 113, 133',
    reaction: 'wink',
    stagePosClass: 'md:left-[1.5%] lg:left-[4%] xl:left-[5.5%] md:top-[52%]',
    anchor: [16, 56],
    restRotate: 2,
    floatY: 12,
    floatDuration: 6.1,
    floatDelay: 0.65,
    parallaxDepth: 28,
  },
  {
    number: '03',
    id: 'github',
    name: 'GitHub',
    shortLabel: 'GitHub',
    handle: 'github.com/luscabatistaz',
    cta: 'Explore Code',
    tagline: 'Code, tools & interactive labs',
    url: 'https://github.com/luscabatistaz',
    accent: '#E2E8F0',
    accentRgb: '226, 232, 240',
    reaction: 'smug',
    stagePosClass: 'md:left-[5%] lg:left-[9%] xl:left-[12%] md:top-[72%]',
    anchor: [22, 76],
    restRotate: -2,
    floatY: 10,
    floatDuration: 5.7,
    floatDelay: 1.15,
    parallaxDepth: 20,
  },
  {
    number: '04',
    id: 'youtube',
    name: 'YouTube',
    shortLabel: 'YouTube',
    handle: '@luscabatistaz',
    cta: 'Watch Videos',
    tagline: 'Breakdowns & studio workflows',
    url: 'https://www.youtube.com/@luscabatistaz',
    accent: '#EF4444',
    accentRgb: '239, 68, 68',
    reaction: 'laugh',
    stagePosClass: 'md:right-[3%] lg:right-[6%] xl:right-[8%] md:top-[32%]',
    anchor: [82, 36],
    restRotate: 3,
    floatY: 12,
    floatDuration: 5.8,
    floatDelay: 0.35,
    parallaxDepth: 24,
  },
  {
    number: '05',
    id: 'x',
    name: 'X / Twitter',
    shortLabel: 'X / Twitter',
    handle: '@luscabatistaz',
    cta: 'Read Updates',
    tagline: 'WIP previews & creative takes',
    url: 'https://x.com/luscabatistaz',
    accent: '#A3FF12',
    accentRgb: '163, 255, 18',
    reaction: 'tongue',
    stagePosClass: 'md:right-[1.5%] lg:right-[4%] xl:right-[5.5%] md:top-[52%]',
    anchor: [84, 56],
    restRotate: -2,
    floatY: 11,
    floatDuration: 5.1,
    floatDelay: 0.95,
    parallaxDepth: 26,
  },
  {
    number: '06',
    id: 'linkedin',
    name: 'LinkedIn',
    shortLabel: 'LinkedIn',
    handle: 'in/luscabatistaz',
    cta: 'Connect Now',
    tagline: 'Collaborations & inquiries',
    url: 'https://www.linkedin.com/in/luscabatistaz/',
    accent: '#38BDF8',
    accentRgb: '56, 189, 248',
    reaction: 'sunglasses',
    stagePosClass: 'md:right-[5%] lg:right-[9%] xl:right-[12%] md:top-[72%]',
    anchor: [78, 76],
    restRotate: 2.5,
    floatY: 10,
    floatDuration: 5.6,
    floatDelay: 0.5,
    parallaxDepth: 20,
  },
];
