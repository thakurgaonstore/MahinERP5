/**
 * SEO & Social Share Metadata Engine for Mahin ERP School Public Websites
 * Dynamically injects Meta tags, OpenGraph tags, Twitter Cards, Google Verification,
 * Google Analytics (gtag), and Schema.org JSON-LD Structured Data for Google Rich Search Results.
 */

// Helper to set or create a <meta> tag
const setMeta = (attribute, attrValue, content) => {
  if (typeof document === 'undefined') return;
  try {
    if (!content) {
      const existing = document.querySelector(`meta[${attribute}="${attrValue}"]`);
      if (existing) existing.remove();
      return;
    }

    let element = document.querySelector(`meta[${attribute}="${attrValue}"]`);
    if (!element) {
      element = document.createElement('meta');
      element.setAttribute(attribute, attrValue);
      document.head.appendChild(element);
    }
    element.setAttribute('content', content);
  } catch (e) {
    // Fail-safe
  }
};

// Helper to set or create a <link> tag
const setLink = (rel, href) => {
  if (typeof document === 'undefined') return;
  try {
    if (!href) return;

    let element = document.querySelector(`link[rel="${rel}"]`);
    if (!element) {
      element = document.createElement('link');
      element.setAttribute(rel, rel);
      document.head.appendChild(element);
    }
    element.setAttribute('href', href);
  } catch (e) {
    // Fail-safe
  }
};

// Helper to inject Schema.org JSON-LD Structured Data for Google Rich Snippets
const setSchemaJsonLd = (schemaObj) => {
  if (typeof document === 'undefined') return;
  try {
    const scriptId = 'school-structured-data-jsonld';
    let script = document.getElementById(scriptId);

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(schemaObj, null, 2);
  } catch (e) {
    // Fail-safe
  }
};

// Helper to inject Google Analytics (gtag.js)
const setGoogleAnalytics = (measurementId) => {
  if (typeof document === 'undefined' || !measurementId || !measurementId.trim()) return;
  try {
    const cleanId = measurementId.trim();
    const scriptId = 'ga-gtag-script';

    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${cleanId}`;
      document.head.appendChild(script);

      const inlineScript = document.createElement('script');
      inlineScript.id = 'ga-gtag-inline';
      inlineScript.textContent = `
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', '${cleanId}');
      `;
      document.head.appendChild(inlineScript);
    }
  } catch (e) {
    // Fail-safe
  }
};

/**
 * Main function to apply SEO metadata to the active school public website
 */
export const applySchoolSeo = ({
  schoolNameBn = '',
  schoolNameEn = '',
  sloganBn = '',
  sloganEn = '',
  logoUrl = '',
  eiin = '',
  schoolCode = '',
  phone = '',
  email = '',
  address = '',
  websiteData = {},
  customPage = null
} = {}) => {
  if (typeof document === 'undefined') return;

  try {
    const seoData = websiteData?.seo || {};
    const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

    // 1. Determine Title
    const schoolPrimaryName = (schoolNameBn || schoolNameEn || 'বিদ্যালয় বাতায়ন').trim();
    let pageTitle = '';

    if (customPage?.title) {
      pageTitle = `${customPage.title} | ${schoolPrimaryName}`;
    } else if (seoData.title && seoData.title.trim()) {
      pageTitle = seoData.title.trim();
    } else {
      const tag = (sloganBn || sloganEn || 'ডিজিটাল শিক্ষা বাতায়ন').trim();
      pageTitle = `${schoolPrimaryName} | ${tag}`;
    }
    document.title = pageTitle;

    // 2. Determine Description (Max ~160 chars for Google)
    let description = '';
    if (customPage?.content) {
      // Strip HTML and get first 155 chars
      const plain = String(customPage.content).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      description = plain.slice(0, 155);
    } else if (seoData.description && seoData.description.trim()) {
      description = seoData.description.trim();
    } else if (websiteData?.about?.description && websiteData.about.description.trim()) {
      description = websiteData.about.description.trim().slice(0, 155);
    } else if (websiteData?.footer?.aboutText && websiteData.footer.aboutText.trim()) {
      description = websiteData.footer.aboutText.trim().slice(0, 155);
    } else {
      description = `${schoolPrimaryName} এর অফিশিয়াল ডিজিটাল শিক্ষা বাতায়ন। অনলাইন ভর্তি, নোটিশ বোর্ড, ফলাফল, একাডেমিক রুটিন ও শিক্ষকদের পরিচিতি। EIIN: ${eiin || 'N/A'}`;
    }

    // 3. Determine Keywords
    let keywords = '';
    if (seoData.keywords && seoData.keywords.trim()) {
      keywords = seoData.keywords.trim();
    } else {
      const kwArr = [
        schoolNameBn,
        schoolNameEn,
        eiin ? `EIIN ${eiin}` : '',
        schoolCode ? `School Code ${schoolCode}` : '',
        'অনলাইন ভর্তি',
        'স্কুল নোটিশ',
        'পরীক্ষার ফলাফল',
        'শিক্ষক পরিচিতি',
        address ? String(address).slice(0, 50) : '',
        'ডিজিটাল শিক্ষা বাতায়ন'
      ].filter(Boolean);
      keywords = kwArr.join(', ');
    }

    // 4. Determine OG Social Image
    const ogImage = (
      seoData.ogImage || 
      websiteData?.slides?.[0]?.bgImg || 
      websiteData?.header?.logoUrl || 
      logoUrl || 
      `${currentOrigin}/pwa-512x512.jpg`
    );

    // 5. Indexing Mode
    const robotsMode = (seoData.indexingMode === 'noindex') ? 'noindex, nofollow' : 'index, follow, max-image-preview:large';

    // ── Apply Standard HTML Meta Tags ──
    setMeta('name', 'description', description);
    setMeta('name', 'keywords', keywords);
    setMeta('name', 'author', schoolPrimaryName);
    setMeta('name', 'robots', robotsMode);

    // ── Apply Canonical URL ──
    const canonicalUrl = (seoData.canonicalUrl && seoData.canonicalUrl.trim()) 
      ? seoData.canonicalUrl.trim() 
      : currentUrl.split('?')[0].split('#')[0];
    setLink('canonical', canonicalUrl);

    // ── Apply Open Graph (Facebook / Messenger / WhatsApp / LinkedIn) ──
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:image', ogImage);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:site_name', schoolPrimaryName);
    setMeta('property', 'og:locale', 'bn_BD');

    // ── Apply Twitter Card Tags ──
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', pageTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', ogImage);

    // ── Google Site Verification ──
    if (seoData.googleSiteVerification && seoData.googleSiteVerification.trim()) {
      setMeta('name', 'google-site-verification', seoData.googleSiteVerification.trim());
    }

    // ── Google Analytics ──
    if (seoData.googleAnalyticsId && seoData.googleAnalyticsId.trim()) {
      setGoogleAnalytics(seoData.googleAnalyticsId.trim());
    }

    // ── Schema.org EducationalOrganization JSON-LD ──
    const socialLinks = [];
    const soc = websiteData?.footer?.social || {};
    if (soc.facebook) socialLinks.push(soc.facebook);
    if (soc.youtube) socialLinks.push(soc.youtube);
    if (soc.twitter) socialLinks.push(soc.twitter);

    const schemaJson = {
      '@context': 'https://schema.org',
      '@type': 'EducationalOrganization',
      'name': schoolPrimaryName,
      'alternateName': schoolNameEn || schoolNameBn || undefined,
      'description': description,
      'url': canonicalUrl,
      'logo': logoUrl || ogImage,
      'image': ogImage,
      'telephone': phone || undefined,
      'email': email || undefined,
      'address': address ? {
        '@type': 'PostalAddress',
        'streetAddress': address,
        'addressCountry': 'BD'
      } : undefined,
      'identifier': eiin ? {
        '@type': 'PropertyValue',
        'name': 'EIIN',
        'value': String(eiin)
      } : undefined,
      'sameAs': socialLinks.length > 0 ? socialLinks : undefined
    };

    setSchemaJsonLd(schemaJson);
  } catch (err) {
    console.warn("SEO application error:", err);
  }
};
