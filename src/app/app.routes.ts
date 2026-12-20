import { Routes } from '@angular/router';
import { NotFound } from './features/not-found/not-found';
import { skillSnapshotResolver, snapshotsResolver } from './core/services/skill-snapshot.resolver';
import { calculatorSlugMatch, skillSeoResolver, skillTitleResolver } from './core/seo/skill-seo';
import { outfitSlugs } from './core/data/skills';
import { siteConfig } from './core/seo/site.config';
import { getXpForLevel } from './core/xp/xp-table';

const notFoundSeo = {
  description: 'The page you requested could not be found.',
  robots: 'noindex',
};

const xpFor99 = getXpForLevel(99).toLocaleString('en-US');

/** schema.org WebSite for the home page. There is no site search, so no SearchAction is declared. */
const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: siteConfig.siteName,
  url: `${siteConfig.siteUrl}/`,
  description:
    'Free Old School RuneScape skill calculators: look up a player, set a level goal and see the XP and actions needed for every training method.',
};

/** Every page route is lazy-loaded (only the 404 page is in the main bundle) so the initial bundle stays small. */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
    title: 'OSRS Skill Calculators and Hiscore Lookup',
    data: { seo: { jsonLd: websiteJsonLd } },
  },
  {
    path: 'skills',
    pathMatch: 'full',
    loadComponent: () => import('./features/skills-index/skills-index').then((m) => m.SkillsIndex),
    title: 'All OSRS Skill Calculators',
    data: {
      seo: {
        description:
          'Every Old School RuneScape skill calculator in one place, with the number of training methods and the level range each one covers.',
      },
    },
  },
  {
    path: 'skills/:skill',
    loadComponent: () =>
      import('./features/skills/skill-calculator/skill-calculator').then((m) => m.SkillCalculator),
    canMatch: [calculatorSlugMatch],
    title: skillTitleResolver,
    resolve: { snapshot: skillSnapshotResolver, seo: skillSeoResolver },
  },
  {
    path: 'xp-calculator',
    loadComponent: () =>
      import('./features/xp-calculator/xp-calculator').then((m) => m.XpCalculator),
    title: 'OSRS XP Calculator for Any Skill',
    data: {
      seo: {
        description:
          'Work out the XP between any two levels in any Old School RuneScape skill, including Attack, Defence, Strength, Hitpoints, Ranged and Slayer.',
      },
    },
  },
  {
    path: 'xp-table',
    loadComponent: () => import('./features/xp-table/xp-table').then((m) => m.XpTable),
    title: 'OSRS XP Table: XP Needed for Every Level',
    data: {
      seo: {
        description: `The experience needed for every Old School RuneScape level, with the XP to the next level, the formula behind it and the virtual levels. Level 99 takes ${xpFor99} XP.`,
      },
    },
  },
  {
    path: 'guides',
    pathMatch: 'full',
    loadComponent: () =>
      import('./features/guides/guides-index/guides-index').then((m) => m.GuidesIndex),
    title: 'OSRS Skilling Reference Guides',
    data: {
      seo: {
        description:
          'Reference tables built from the calculator data: prayer altar XP, farming patch requirements and skilling outfit bonuses.',
      },
    },
  },
  {
    path: 'guides/prayer-altar-xp',
    loadComponent: () =>
      import('./features/guides/prayer-altar-xp/prayer-altar-xp').then((m) => m.PrayerAltarXp),
    resolve: { ready: snapshotsResolver('prayer') },
    title: 'Prayer XP by Altar and Offering Multiplier',
    data: {
      seo: {
        description:
          'The XP every bone and ash gives at each altar and offering multiplier used by the Prayer calculator, in one table.',
      },
    },
  },
  {
    path: 'guides/farming-patches',
    loadComponent: () =>
      import('./features/guides/farming-patches/farming-patches').then((m) => m.FarmingPatches),
    resolve: { ready: snapshotsResolver('farming') },
    title: 'OSRS Farming Patch Locations and Requirements',
    data: {
      seo: {
        description:
          'Every farming patch location in the data by patch type, with the Farming level, quest and other-skill requirements, plus the crops and their XP.',
      },
    },
  },
  {
    path: 'guides/skilling-outfits',
    loadComponent: () =>
      import('./features/guides/skilling-outfits/skilling-outfits').then((m) => m.SkillingOutfits),
    resolve: { ready: snapshotsResolver(...outfitSlugs) },
    title: 'Skilling Outfits and XP Bonuses',
    data: {
      seo: {
        description:
          'The skilling outfits and the goldsmith gauntlets in the calculator data: each piece, the XP bonus it adds and the full set bonus.',
      },
    },
  },
  {
    path: 'faq',
    loadComponent: () => import('./features/pages/faq/faq').then((m) => m.Faq),
    title: 'FAQ: How the OSRS Calculators Work',
    data: {
      seo: {
        description:
          'How the calculators work out XP, actions needed, prices and profit, where the data comes from, how fresh it is and what is stored in your browser.',
      },
    },
  },
  {
    path: 'about',
    loadComponent: () => import('./features/pages/about/about').then((m) => m.About),
    title: 'About OSRS Calc Tool',
    data: {
      seo: {
        description:
          'What OSRS Calc Tool does, what it does not do, and where its hiscore, price and skill data comes from. A fan-made tool, not affiliated with Jagex.',
      },
    },
  },
  {
    path: 'contact',
    loadComponent: () => import('./features/pages/contact/contact').then((m) => m.Contact),
    title: 'Contact OSRS Calc Tool',
    data: {
      seo: {
        description:
          'How to report a wrong figure, a bug or a suggestion for OSRS Calc Tool through the public issue tracker.',
      },
    },
  },
  {
    path: 'privacy',
    loadComponent: () => import('./features/pages/privacy/privacy').then((m) => m.Privacy),
    title: 'Privacy Policy',
    data: {
      seo: {
        description:
          'What OSRS Calc Tool stores in your browser, what is sent when you look up a player, who processes requests, and how Google advertising cookies work.',
      },
    },
  },
  {
    path: 'terms',
    loadComponent: () => import('./features/pages/terms/terms').then((m) => m.Terms),
    title: 'Terms of Use',
    data: {
      seo: {
        description:
          'The terms for using OSRS Calc Tool: accuracy of figures, acceptable use, third-party services and limits on liability.',
      },
    },
  },
  { path: 'not-found', component: NotFound, title: 'Page not found', data: { seo: notFoundSeo } },
  { path: '**', component: NotFound, title: 'Page not found', data: { seo: notFoundSeo } },
];
