import type { SeoPageMeta } from './pages';

export const SITE_ORIGIN = 'https://bitsflow.in';
export const GRAWITY_ORIGIN = 'https://www.grawity.in';
export const FOUNDER_ORIGIN = 'https://saifullahsiddiqui.com';
export const REPO_URL = 'https://github.com/siddiqui-saifullah/bitsflow';

export function buildStructuredData(page: SeoPageMeta) {
  const orgId = `${GRAWITY_ORIGIN}/#organization`;
  const personId = `${FOUNDER_ORIGIN}/#person`;
  const websiteId = `${SITE_ORIGIN}/#website`;
  const softwareId = `${SITE_ORIGIN}/#software`;
  const pageId = `${SITE_ORIGIN}${page.path}#webpage`;

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: 'Grawity',
      url: `${GRAWITY_ORIGIN}/`,
      description:
        'Grawity is a software company that builds digital products across different domains, including BitsFlow and education technology, and creates custom software, websites, and web applications for clients.',
      founder: { '@id': personId },
      sameAs: [`${GRAWITY_ORIGIN}/`],
    },
    {
      '@type': 'Person',
      '@id': personId,
      name: 'Saifullah Siddiqui',
      url: `${FOUNDER_ORIGIN}/`,
      jobTitle: 'Founder of Grawity & Creator of BitsFlow',
      worksFor: { '@id': orgId },
      knowsAbout: [
        'Custom software development',
        'Web applications',
        'Education technology',
        'Browser-based developer & document utilities',
      ],
      sameAs: [
        `${FOUNDER_ORIGIN}/`,
        'https://github.com/siddiqui-saifullah',
      ],
    },
    {
      '@type': 'SoftwareApplication',
      '@id': softwareId,
      name: 'BitsFlow',
      url: `${SITE_ORIGIN}/`,
      description:
        'A free browser-based utility platform by Grawity for PDF, image, developer, text, file, security, calculator, and productivity tasks.',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Any modern web browser',
      publisher: { '@id': orgId },
      creator: { '@id': personId },
      codeRepository: REPO_URL,
      isAccessibleForFree: true,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      featureList: [
        'Merge, split, compress, rotate, watermark, and create PDFs locally',
        'Browser document scanner with auto corner detection and perspective correction',
        'Exact KB photo & signature compressor (20KB, 50KB, 100KB)',
        'JSON formatter, TypeScript generator, JWT decoder, Regex tester, and code diff',
        'AES-256-GCM local file encryption, ZIP safe extractor, and QR generator/scanner',
        'Indian GST, EMI, SIP, 75% attendance, CGPA, and PDF tax invoice tools',
      ],
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: `${SITE_ORIGIN}/`,
      name: 'BitsFlow',
      alternateName: ['BitsFlow Tools', 'BitsFlow by Grawity'],
      publisher: { '@id': orgId },
      creator: { '@id': personId },
      about: { '@id': softwareId },
      inLanguage: 'en',
    },
    {
      '@type': page.type || 'WebPage',
      '@id': pageId,
      url: `${SITE_ORIGIN}${page.path}`,
      name: page.title,
      description: page.description,
      isPartOf: { '@id': websiteId },
      about:
        page.key === 'founder'
          ? { '@id': personId }
          : page.key === 'about-grawity'
            ? { '@id': orgId }
            : { '@id': softwareId },
      inLanguage: 'en',
    },
  ];

  if (page.path !== '/') {
    const parts = page.path.split('/').filter(Boolean);
    const crumbs = [{ name: 'Home', path: '/' }];
    let accPath = '';
    for (const part of parts) {
      accPath += `/${part}`;
      crumbs.push({
        name: part
          .split('-')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' '),
        path: accPath,
      });
    }
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${pageId}-breadcrumbs`,
      itemListElement: crumbs.map((c, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: c.name,
        item: `${SITE_ORIGIN}${c.path}`,
      })),
    });
  }

  if (page.faqs && page.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${SITE_ORIGIN}${page.path}#faq`,
      url: `${SITE_ORIGIN}${page.path}`,
      mainEntity: page.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
