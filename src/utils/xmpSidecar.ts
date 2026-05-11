import type { Photo, IPTCData, Rating, ColorLabel, Flag } from '../types/photo';

// ─── Path helper ──────────────────────────────────────────────────────────────

export function xmpPathForPhoto(photoPath: string): string {
  const slashIdx = Math.max(photoPath.lastIndexOf('/'), photoPath.lastIndexOf('\\'));
  const dotIdx = photoPath.lastIndexOf('.');
  if (dotIdx > slashIdx) return photoPath.slice(0, dotIdx) + '.xmp';
  return photoPath + '.xmp';
}

// ─── Generation ───────────────────────────────────────────────────────────────

function esc(s: string | undefined | null): string {
  if (!s) return '';
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function attr(name: string, val: string | undefined | null): string {
  return val ? `\n      ${name}="${esc(val)}"` : '';
}

function textEl(tag: string, val: string | undefined | null): string {
  if (!val) return '';
  return `\n      <${tag}><rdf:Alt><rdf:li xml:lang="x-default">${esc(val)}</rdf:li></rdf:Alt></${tag}>`;
}

function seqEl(tag: string, val: string | undefined | null): string {
  if (!val) return '';
  return `\n      <${tag}><rdf:Seq><rdf:li>${esc(val)}</rdf:li></rdf:Seq></${tag}>`;
}

export function generateXMP(photo: Pick<Photo, 'iptc' | 'rating' | 'colorLabel' | 'flag'>): string {
  const { iptc, rating, colorLabel, flag } = photo;
  const keywords = iptc.keywords ?? [];
  const kwBag = keywords.length
    ? `\n      <dc:subject><rdf:Bag>${keywords.map((k) => `<rdf:li>${esc(k)}</rdf:li>`).join('')}</rdf:Bag></dc:subject>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Photo Mechanic Plus">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/"
      xmlns:Iptc4xmpCore="http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/"
      xmlns:pm="http://photomechanicplus.app/xmp/1.0/"${attr('xmp:Rating', String(rating))}${attr('pm:colorLabel', colorLabel)}${attr('pm:flag', flag)}${attr('photoshop:Headline', iptc.headline)}${attr('photoshop:Credit', iptc.credit)}${attr('photoshop:Source', iptc.source)}${attr('photoshop:City', iptc.city)}${attr('photoshop:State', iptc.state)}${attr('photoshop:Country', iptc.country)}${attr('Iptc4xmpCore:CountryCode', iptc.countryCode)}${attr('Iptc4xmpCore:Location', iptc.location)}${attr('Iptc4xmpCore:JobID', iptc.jobIdentifier)}${attr('Iptc4xmpCore:Instructions', iptc.instructions)}${attr('Iptc4xmpCore:TransmissionReference', iptc.transmissionReference)}${attr('Iptc4xmpCore:CiJobTitle', iptc.creatorJobTitle)}${attr('Iptc4xmpCore:CiEmailWork', iptc.creatorEmail)}${attr('Iptc4xmpCore:CiTelWork', iptc.creatorPhone)}${attr('Iptc4xmpCore:CiUrlWork', iptc.creatorWebsite)}
    >${textEl('dc:description', iptc.caption)}${textEl('dc:title', iptc.title)}${textEl('dc:rights', iptc.copyright)}${textEl('xmpRights:UsageTerms', iptc.rightsUsageTerms)}${seqEl('dc:creator', iptc.creator)}${kwBag}
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
`;
}

// ─── Parsing ──────────────────────────────────────────────────────────────────

interface XMPData {
  iptc: Partial<IPTCData>;
  rating?: Rating;
  colorLabel?: ColorLabel;
  flag?: Flag;
}

function xmlAttr(xml: string, name: string): string | undefined {
  // Match name="value" or name='value'
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:/g, '\\:');
  const m = xml.match(new RegExp(`${escaped}=["']([^"']*)["']`));
  return m?.[1] || undefined;
}

function xmlTextEl(xml: string, tag: string): string | undefined {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:/g, '\\:');
  // Try to find <tag>...<rdf:li ...>TEXT</rdf:li>...</tag>
  const liMatch = xml.match(new RegExp(`<${escaped}>[\\s\\S]*?<rdf:li[^>]*>([^<]*)<\\/rdf:li>`));
  if (liMatch) return liMatch[1].trim() || undefined;
  // Fallback: <tag>TEXT</tag>
  const direct = xml.match(new RegExp(`<${escaped}[^>]*>([^<]+)<\\/${escaped}>`));
  return direct?.[1].trim() || undefined;
}

function xmlKeywords(xml: string): string[] {
  const subjectMatch = xml.match(/<dc:subject>[\s\S]*?<\/dc:subject>/);
  if (!subjectMatch) return [];
  return Array.from(subjectMatch[0].matchAll(/<rdf:li>([^<]*)<\/rdf:li>/g))
    .map((m) => m[1].trim())
    .filter(Boolean);
}

function unesc(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function parseXMP(xml: string): XMPData {
  const a = (name: string) => {
    const v = xmlAttr(xml, name);
    return v ? unesc(v) : undefined;
  };
  const t = (tag: string) => {
    const v = xmlTextEl(xml, tag);
    return v ? unesc(v) : undefined;
  };

  const ratingStr = a('xmp:Rating');
  const rating = ratingStr !== undefined ? (Math.max(0, Math.min(5, parseInt(ratingStr, 10))) as Rating) : undefined;
  const colorLabel = a('pm:colorLabel') as ColorLabel | undefined;
  const flag = a('pm:flag') as Flag | undefined;
  const keywords = xmlKeywords(xml);

  const iptc: Partial<IPTCData> = {
    caption:                  t('dc:description'),
    title:                    t('dc:title'),
    copyright:                t('dc:rights'),
    rightsUsageTerms:         t('xmpRights:UsageTerms'),
    creator:                  t('dc:creator') ?? a('dc:creator'),
    headline:                 a('photoshop:Headline'),
    credit:                   a('photoshop:Credit'),
    source:                   a('photoshop:Source'),
    city:                     a('photoshop:City'),
    state:                    a('photoshop:State'),
    country:                  a('photoshop:Country'),
    countryCode:              a('Iptc4xmpCore:CountryCode'),
    location:                 a('Iptc4xmpCore:Location'),
    jobIdentifier:            a('Iptc4xmpCore:JobID'),
    instructions:             a('Iptc4xmpCore:Instructions'),
    transmissionReference:    a('Iptc4xmpCore:TransmissionReference'),
    creatorJobTitle:          a('Iptc4xmpCore:CiJobTitle'),
    creatorEmail:             a('Iptc4xmpCore:CiEmailWork'),
    creatorPhone:             a('Iptc4xmpCore:CiTelWork'),
    creatorWebsite:           a('Iptc4xmpCore:CiUrlWork'),
    keywords:                 keywords.length > 0 ? keywords : undefined,
  };

  // Remove undefined keys
  (Object.keys(iptc) as (keyof IPTCData)[]).forEach((k) => {
    if (iptc[k] === undefined) delete iptc[k];
  });

  return { iptc, rating, colorLabel, flag };
}
