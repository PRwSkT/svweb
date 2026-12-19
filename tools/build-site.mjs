import { mkdirSync, copyFileSync, writeFileSync, existsSync, rmSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createClient } from '@supabase/supabase-js';
import crypto from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as yaml from "js-yaml";
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, "dist");
const siteUrl = (process.env.SITE_URL || "https://somkidvittaya.ac.th").replace(/\/$/, "");
const defaultPortalUrl = process.env.SV_PORTAL_URL || "https://sv-portal.somkidvittaya.ac.th";

const supabaseUrl = process.env.SUPABASE_URL || 'https://ufsqavndpjphowuacxfi.supabase.co';
const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_bi6FJMmLsPv85TEnpRwp6Q_uRH9I4JP';
const supabase = createClient(supabaseUrl, supabaseKey);

function isForMainSite(item) {
  if (!item || !Array.isArray(item.site_targets) || item.site_targets.length === 0) return true;
  return item.site_targets.includes('somkidvittaya');
}

function isNewsVisible(item) {
  if (!isForMainSite(item)) return false;
  if (item.is_published === false) return false;
  if (item.scheduled_at && new Date(item.scheduled_at) > new Date()) return false;
  return true;
}

function isAlbumVisible(item) {
  if (!isForMainSite(item)) return false;
  return item.is_published !== false;
}

function sortAlbumPhotos(photos) {
  return [...(photos || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

function pickLocale(item, fieldBase, locale) {
  if (!item) return '';
  const clean = (v) => (typeof v === 'string' ? v.trim() : v || '');
  if (locale === 'th') return clean(item[`${fieldBase}_th`]) || clean(item[`${fieldBase}_en`]) || '';
  if (locale === 'en') return clean(item[`${fieldBase}_en`]) || clean(item[`${fieldBase}_th`]) || '';
  const zhVal = clean(item[`${fieldBase}_zh`]) || clean(item[`${fieldBase}_en`]) || clean(item[`${fieldBase}_th`]) || '';
  return String(zhVal).replace(/Somkidvittaya\s*学校/g, 'somkidvittaya学校');
}

function formatDate(val, locale, opts) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  const localeCode = locale === 'th' ? 'th-TH' : locale === 'zh' ? 'zh-CN' : 'en-US';
  return d.toLocaleDateString(localeCode, opts);
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

// Fetch dynamic data for build
let dynamicData = { personnel: [], news: [], albums: [], calendar: [], documents: [] };
try {
  console.log("Fetching dynamic data from Supabase...");
  const results = await Promise.allSettled([
    supabase.from('personnel').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('news').select('*').eq('is_published', true).order('published_at', { ascending: false }).limit(20),
    supabase.from('albums').select('*, album_photos(*)').order('event_date', { ascending: false }).limit(20),
    supabase.from('calendar_events').select('*').order('start_date', { ascending: true }),
    supabase.from('documents').select('*').order('created_at', { ascending: false })
  ]);
  
  if (results[0].status === 'fulfilled' && results[0].value.data) dynamicData.personnel = results[0].value.data;
  if (results[1].status === 'fulfilled' && results[1].value.data) {
    dynamicData.news = results[1].value.data.filter(isNewsVisible);
  }
  if (results[2].status === 'fulfilled' && results[2].value.data) {
    dynamicData.albums = results[2].value.data
      .filter(isAlbumVisible)
      .map((a) => ({ ...a, album_photos: sortAlbumPhotos(a.album_photos) }));
  }
  if (results[3].status === 'fulfilled' && results[3].value.data) dynamicData.calendar = results[3].value.data;
  if (results[4].status === 'fulfilled' && results[4].value.data) dynamicData.documents = results[4].value.data;
  console.log(`Fetched ${dynamicData.personnel.length} personnel, ${dynamicData.news.length} news, ${dynamicData.albums.length} albums, ${dynamicData.calendar.length} events, ${dynamicData.documents.length} docs.`);
} catch (e) {
  console.error("Failed to fetch Supabase data:", e.message);
}


const locales = {
  th: {
    label: "ไทย",
    dir: "",
    home: "/",
    nav: ["เกี่ยวกับเรา", "หลักสูตร", "รับสมัคร", "ชีวิตในโรงเรียน", "ผู้ปกครอง", "ข่าวสาร", "somkid+", "ติดต่อ"],
    ctaTour: "นัดเยี่ยมชม",
    ctaApply: "สมัครเรียน",
    ctaGuide: "ดาวน์โหลดคู่มือ",
    portal: "เข้าสู่ SV Portal",
    readMore: "อ่านเพิ่มเติม",
    formName: "ชื่อ-นามสกุล",
    formPhone: "หมายเลขโทรศัพท์",
    formEmail: "อีเมล",
    formLevel: "ระดับชั้นที่สนใจ",
    formMessage: "ข้อความ",
    submit: "ส่งข้อมูล",
    footer: "โรงเรียนสองภาษา Pre-Prep School - ประถมศึกษา จ.ระยอง",
    langTitle: "ภาษา",
    address: "80/5 ถ.หลังวัดป่าประดู่ ต.ท่าประดู่ อ.เมืองระยอง จ.ระยอง 21000 ประเทศไทย"
  },
  en: {
    label: "English",
    dir: "/en",
    home: "/en/",
    nav: ["About", "Academics", "Admissions", "Student Life", "Parents", "News", "somkid+", "Contact"],
    ctaTour: "Book a Tour",
    ctaApply: "Apply Now",
    ctaGuide: "Download Guide",
    portal: "SV Portal",
    readMore: "Read more",
    formName: "Full name",
    formPhone: "Phone",
    formEmail: "Email",
    formLevel: "Grade Level of Interest",
    formMessage: "Message",
    submit: "Submit",
    footer: "Bilingual school for Pre-Prep School to Primary in Rayong",
    langTitle: "Language",
    address: "80/5 Lang Wat Pa Pradu Rd, Tha Pradu, Mueang Rayong, Rayong 21000, Thailand"
  },
  zh: {
    label: "中文",
    dir: "/zh",
    home: "/zh/",
    nav: ["关于我们", "课程", "招生", "校园生活", "家长", "新闻", "somkid+", "联系"],
    ctaTour: "预约参观",
    ctaApply: "立即申请",
    ctaGuide: "下载手册",
    portal: "SV Portal",
    readMore: "阅读更多",
    formName: "姓名",
    formPhone: "电话",
    formEmail: "电子邮件",
    formLevel: "意向年级",
    formMessage: "留言",
    submit: "提交",
    footer: "位于罗勇府的双语学校，涵盖幼儿预备班至小学",
    langTitle: "语言",
    address: "泰国罗勇市 Tha Pradu 区 Lang Wat Pa Pradu 路 80/5 号，邮政编码：21000"
  }
};

const siteSettings = yaml.load(readFileSync(join(root, 'content/settings/site.yml'), 'utf8'));
const globals = yaml.load(readFileSync(join(root, 'content/settings/globals.yml'), 'utf8'));
const portalUrl = siteSettings.portal_url || defaultPortalUrl;
const somkidplusUrl = siteSettings.somkidplus_url || "https://somkidplus.somkidvittaya.ac.th";

const navItems = [
  ["about", "/about/"],
  ["academics", "/academics/"],
  ["admissions", "/admissions/"],
  ["student-life", "/student-life/"],
  ["parents", "/parents/"],
  ["news", "/news/"],
  ["somkidplus", somkidplusUrl],
  ["contact", "/contact/"]
];


const pageMap = new Map();
const imageHashMap = new Map();
const videoHashMap = new Map();
for (const file of readdirSync(join(root, 'content/pages'))) {
  if (!file.endsWith('.yml')) continue;
  const data = yaml.load(readFileSync(join(root, 'content/pages', file), 'utf8'));
  
  if (!pageMap.has(data.id)) {
    pageMap.set(data.id, {
      id: data.id,
      path: data.path,
      image: {},
      nav: data.nav || null,
      type: data.type || null,
      title: {},
      eyebrow: {},
      summary: {},
      seo: {},
      sections: {}
    });
  }
  
  const p = pageMap.get(data.id);
  const l = data.lang || 'th';
  
  if (data.image) p.image[l] = data.image;
  if (data.title) p.title[l] = data.title;
  if (data.eyebrow) p.eyebrow[l] = data.eyebrow;
  if (data.summary) p.summary[l] = data.summary;
  if (data.seo) p.seo[l] = data.seo;
  if (data.sections) p.sections[l] = data.sections;
  if (data.signoff) { p.signoff = p.signoff || {}; p.signoff[l] = data.signoff; }
  if (data.epilogue) p.epilogue = p.epilogue || {};
  if (data.epilogue) p.epilogue[l] = data.epilogue;
  if (data.intro) p.intro = p.intro || {};
  if (data.intro) p.intro[l] = data.intro;
  if (data.chart) {
    p.chart = p.chart || {};
    p.chart[l] = data.chart[l] || data.chart;
  }
  if (data.type && !p.type) p.type = data.type;
  
  // Get file modification time for sitemap
  const stat = statSync(join(root, 'content/pages', file));
  if (!p.lastmod || stat.mtime > p.lastmod) {
    p.lastmod = stat.mtime;
  }
}

function pageImage(page, locale) {
  if (!page || !page.image) return "";
  if (typeof page.image === "string") return page.image;
  return page.image[locale] || page.image.th || page.image.en || Object.values(page.image)[0] || "";
}

const pages = Array.from(pageMap.values());

const seoFallback = {
  th: ["โรงเรียนสมคิดวิทยา | Somkidvittaya School", "โรงเรียนสมคิดวิทยา โรงเรียนสองภาษา จ.ระยอง สำหรับ Pre-Prep School, Prep School และประถมศึกษา"],
  en: ["Somkidvittaya School", "Somkidvittaya School is a bilingual school in Rayong for Pre-Prep School, Prep School, and Primary."],
  zh: ["somkidvittaya学校", "somkidvittaya学校是罗勇府双语学校，提供幼儿预备班、幼儿园和小学课程。"]
};

function t(page, key, locale) {
  return page[key]?.[locale] || page[key]?.th || "";
}

function localizedPath(path, locale) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("//")) return path;
  if (locale === "th") return path;
  return `${locales[locale].dir}${path === "/" ? "/" : path}`;
}

function pageUrl(path, locale) {
  return `${siteUrl}${localizedPath(path, locale)}`;
}

function assetPath(value, fallback = "real-1.jpg") {
  const image = String(value || fallback);
  if (image.startsWith("http://") || image.startsWith("https://")) return validateUrl(image);
  const normalized = image.startsWith("/assets/images/")
    ? image.slice("/assets/images/".length).split("?")[0]
    : image.startsWith("/")
      ? null
      : image.replace(/^\/+/, "").split("?")[0];
  if (normalized && imageHashMap.has(normalized)) {
    return validateUrl(`/assets/images/${normalized}?v=${imageHashMap.get(normalized)}`);
  }
  if (image.startsWith("/")) return validateUrl(image);
  return validateUrl(`/assets/images/${image}`);
}

function videoAssetPath(filename) {
  const clean = String(filename || "").replace(/^\/+/, "").split("?")[0];
  if (videoHashMap.has(clean)) {
    return validateUrl(`/assets/videos/${clean}?v=${videoHashMap.get(clean)}`);
  }
  return validateUrl(`/assets/videos/${clean}`);
}

const imageFocalPoints = {
  "real-1.jpg": { desktop: "50% 32%", mobile: "18% 35%" },
  "real-2.jpg": { desktop: "48% 28%", mobile: "48% 28%" },
  "real-3.jpg": { desktop: "52% 38%", mobile: "58% 36%" },
  "real-4.jpg": { desktop: "42% 28%", mobile: "34% 26%" },
  "real-5.jpg": { desktop: "50% 28%", mobile: "50% 28%" },
  "real-6.jpg": { desktop: "46% 52%", mobile: "46% 52%" },
  "pre-k-program.jpg": { desktop: "55% 24%", mobile: "55% 24%" },
  "primary-program.jpg": { desktop: "48% 24%", mobile: "48% 24%" },
  "trilingual-program.jpg": { desktop: "50% 38%", mobile: "50% 38%" },
  "director.png": { desktop: "50% 18%", mobile: "50% 18%" },
  "manager.png": { desktop: "50% 18%", mobile: "50% 18%" }
};

function focalStyle(value, fallback = "real-1.jpg") {
  const raw = String(value || fallback).split("?")[0];
  const base = raw.split("/").pop();
  const fp = imageFocalPoints[base];
  if (!fp) return "";
  return ` style="--fp-desktop: ${fp.desktop}; --fp-mobile: ${fp.mobile};"`;
}

function absoluteAssetUrl(value, fallback = "real-1.jpg") {
  const image = assetPath(value, fallback);
  if (image.startsWith("http://") || image.startsWith("https://")) return image;
  return `${siteUrl}${image}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;")
    .replaceAll("`", "&#x60;");
}

function validateUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (trimmed.toLowerCase().startsWith("javascript:")) {
    return "#";
  }
  return escapeHtml(trimmed);
}

function button(label, href, variant = "primary") {
  const arrow = variant.includes("primary") || variant.includes("secondary") ? '<span class="arrow" aria-hidden="true">→</span>' : '';
  return `<a class="button ${variant}" href="${href}">${escapeHtml(label)}${arrow}</a>`;
}

function languageSelect(page, locale) {
  const globeIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-globe"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`;
  
  const langNames = { th: "ภาษาไทย (TH)", en: "English (EN)", zh: "中文 (ZH)" };
  const options = Object.keys(locales).map((code) => {
    const active = code === locale ? ' active' : '';
    return `<a href="${localizedPath(page.path, code)}" class="lang-option${active}"><span>${langNames[code]}</span></a>`;
  }).join("");
  
  return `
    <div class="lang-wrapper" style="position: relative; display: inline-flex;">
      <button class="language-switch" type="button" aria-haspopup="true" aria-label="${escapeHtml(locales[locale].langTitle)}">
        ${globeIcon} <span>${locale.toUpperCase()}</span>
      </button>
      <div id="lang-menu" style="position: absolute; top: 100%; right: 0; margin-top: 8px; z-index: 100;">
        <div class="lang-dropdown">
          ${options}
        </div>
      </div>
    </div>
  `;
}

function header(page, locale) {
  const l = locales[locale];
  const navLinks = navItems.map(([key, href], index) => {
    const active = page.nav === key ? " aria-current=\"page\"" : "";
    
    
    if (key === "student-life") {
      return `<div class="nav-item-dropdown">
        <a href="${localizedPath(href, locale)}"${active} class="has-dropdown"><span>${escapeHtml(l.nav[index])}</span> <i data-feather="chevron-down" class="dropdown-icon"></i></a>
        <div class="mega-menu">
          <div class="mega-menu-content">
            <div class="mega-column">
              <h4>${locale === 'th' ? 'ชีวิตในโรงเรียน' : locale === 'zh' ? '校园生活' : 'Student Life'}</h4>
              <ul>
                <li><a href="${localizedPath('/student-life/', locale)}">${locale === 'th' ? 'กิจกรรมและสิ่งแวดล้อม' : locale === 'zh' ? '活动与环境' : 'Activities & Environment'}</a></li>
                <li><a href="${localizedPath('/student-life/gallery/', locale)}">${locale === 'th' ? 'แกลเลอรีภาพกิจกรรม' : locale === 'zh' ? '活动图库' : 'Photo Gallery'}</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>`;
    }

    if (key === "parents") {
      return `<div class="nav-item-dropdown">
        <a href="${localizedPath(href, locale)}"${active} class="has-dropdown"><span>${escapeHtml(l.nav[index])}</span> <i data-feather="chevron-down" class="dropdown-icon"></i></a>
        <div class="mega-menu">
          <div class="mega-menu-content">
            <div class="mega-column">
              <h4>${locale === 'th' ? 'สำหรับผู้ปกครอง' : locale === 'zh' ? '家长专区' : 'For Parents'}</h4>
              <ul>
                <li><a href="${localizedPath('/parents/', locale)}">${locale === 'th' ? 'คำแนะนำสำหรับผู้ปกครอง' : locale === 'zh' ? '家长指南' : 'Parent Guide'}</a></li>
                <li><a href="${localizedPath('/parents/documents/', locale)}">${locale === 'th' ? 'ศูนย์ดาวน์โหลดเอกสาร' : locale === 'zh' ? '文档下载中心' : 'Document Hub'}</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>`;
    }
    if (key === "about") {
      return `<div class="nav-item-dropdown">
        <a href="${localizedPath(href, locale)}"${active} class="has-dropdown"><span>${escapeHtml(l.nav[index])}</span> <i data-feather="chevron-down" class="dropdown-icon"></i></a>
        <div class="mega-menu">
          <div class="mega-menu-content">
            <div class="mega-column">
              <h4>${locale === 'th' ? 'เกี่ยวกับโรงเรียน' : locale === 'zh' ? '关于学校' : 'About the School'}</h4>
              <ul>
                <li><a href="${localizedPath('/about/', locale)}">${locale === 'th' ? 'ประวัติโรงเรียน' : locale === 'zh' ? '学校历史' : 'Our History'}</a></li>
                <li><a href="${localizedPath('/about/vision/', locale)}">${locale === 'th' ? 'วิสัยทัศน์และพันธกิจ' : locale === 'zh' ? '愿景与使命' : 'Vision & Mission'}</a></li>
                <li><a href="${localizedPath('/about/facilities/', locale)}">${locale === 'th' ? 'สิ่งอำนวยความสะดวก' : locale === 'zh' ? '校园设施' : 'Facilities'}</a></li>
                <li><a href="${localizedPath('/about/faculty/', locale)}">${locale === 'th' ? 'ทำเนียบบุคลากร' : locale === 'zh' ? '教职员工' : 'Faculty Directory'}</a></li>
                <li><a href="${localizedPath('/director/', locale)}">${locale === 'th' ? 'สารจากผู้อำนวยการ' : locale === 'zh' ? '校长致辞' : 'Director\'s Message'}</a></li>
                <li><a href="${localizedPath('/manager/', locale)}">${locale === 'th' ? 'สารจากผู้จัดการ' : locale === 'zh' ? '经理致辞' : 'Manager\'s Message'}</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>`;
    }
    if (key === "academics") {
      return `<div class="nav-item-dropdown">
        <a href="${localizedPath(href, locale)}"${active} class="has-dropdown"><span>${escapeHtml(l.nav[index])}</span> <i data-feather="chevron-down" class="dropdown-icon"></i></a>
        <div class="mega-menu">
          <div class="mega-menu-content">
            <div class="mega-column">
              <h4>${locale === 'th' ? 'หลักสูตรทั้งหมด' : locale === 'zh' ? '所有课程' : 'All Programs'}</h4>
              <ul>
                <li><a href="${localizedPath('/academics/', locale)}">${locale === 'th' ? 'ข้อมูลหลักสูตรทั้งหมด' : locale === 'zh' ? '所有课程信息' : 'All Programs'}</a></li>
                <li><a href="${localizedPath('/academics/pre-kindergarten/', locale)}">${locale === 'th' ? 'Pre-Prep School (เตรียมอนุบาล 1.5 ปี+)' : locale === 'zh' ? 'Pre-Prep School (幼儿预备班 1.5岁+)' : 'Pre-Prep School (1.5+ yrs)'}</a></li>
                <li><a href="${localizedPath('/academics/kindergarten/', locale)}">${locale === 'th' ? 'Prep School (ปฐมวัย)' : locale === 'zh' ? 'Prep School (幼儿园)' : 'Prep School'}</a></li>
                <li><a href="${localizedPath('/academics/primary/', locale)}">${locale === 'th' ? 'ประถมศึกษา' : locale === 'zh' ? '小学' : 'Primary'}</a></li>
                <li><a href="${localizedPath('/academics/trilingual/', locale)}">${locale === 'th' ? 'หลักสูตร 3 ภาษา (เร็วๆ นี้)' : locale === 'zh' ? '三语课程（即将推出）' : 'Trilingual (Coming Soon)'}</a></li>
                <li><a href="${localizedPath('/academics/approach/', locale)}">${locale === 'th' ? 'แนวทางการจัดการเรียนรู้' : locale === 'zh' ? '教学理念' : 'Learning Approach'}</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>`;
    } else if (key === "admissions") {
      return `<div class="nav-item-dropdown">
        <a href="${localizedPath(href, locale)}"${active} class="has-dropdown"><span>${escapeHtml(l.nav[index])}</span> <i data-feather="chevron-down" class="dropdown-icon"></i></a>
        <div class="mega-menu">
          <div class="mega-menu-content">
            <div class="mega-column">
              <h4>${locale === 'th' ? 'การรับสมัคร' : locale === 'zh' ? '招生' : 'Admissions'}</h4>
              <ul>
                <li><a href="${localizedPath('/admissions/', locale)}">${locale === 'th' ? 'ข้อมูลการรับสมัคร' : locale === 'zh' ? '招生信息' : 'Admissions Info'}</a></li>
                <li><a href="${localizedPath('/admissions/process/', locale)}">${locale === 'th' ? 'ขั้นตอนการสมัคร' : locale === 'zh' ? '申请流程' : 'Admissions Process'}</a></li>
                <li><a href="${localizedPath('/admissions/fees/', locale)}">${locale === 'th' ? 'ค่าธรรมเนียม' : locale === 'zh' ? '学费' : 'Fees'}</a></li>
                <li><a href="${localizedPath('/admissions/faq/', locale)}">${locale === 'th' ? 'คำถามที่พบบ่อย' : locale === 'zh' ? '常见问题' : 'FAQ'}</a></li>
                <li><a href="${localizedPath('/visit/', locale)}">${l.ctaTour}</a></li>
                <li><a href="${localizedPath('/admissions/apply/', locale)}">${locale === 'th' ? 'กรอกใบสมัคร' : locale === 'zh' ? '立即申请' : 'Apply Now'}</a></li>
              </ul>
            </div>
          </div>
        </div>
      </div>`;
    }
    const isExternal = href.startsWith("http://") || href.startsWith("https://");
    const targetRel = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${localizedPath(href, locale)}"${active}${targetRel}>${escapeHtml(l.nav[index])}</a>`;
  }).join("");

  return `<header class="site-header">
    <a class="skip-link" href="#main">Skip to content</a>
    <div class="utility-bar">
      <span>Somkidvittaya School</span>
      <span>66 Years of Learning</span>
      <a href="${portalUrl}">${l.portal}</a>
    </div>
    <div class="topbar">
      <a class="brand" href="${l.home}" aria-label="Somkidvittaya School home">
        <img src="/assets/images/logo.png" alt="Somkidvittaya School Logo" class="brand-logo" width="60" height="60">
      </a>
      <nav id="site-nav" class="site-nav" data-site-nav>${navLinks}</nav>
      <div class="header-actions" style="position: relative;">${languageSelect(page, locale)}${button(l.ctaTour, localizedPath("/visit/", locale), "primary small")}</div>
      <button class="menu-button" type="button" data-menu-button aria-expanded="false" aria-controls="site-nav" aria-label="${locale === "th" ? "เปิดเมนูหลัก" : locale === "en" ? "Open main menu" : "打开主菜单"}"><span></span><span></span><span></span></button>
    </div>
  </header>`;
}

function footer(locale) {
  const l = locales[locale];
  const schoolAddress = escapeHtml(l.address || siteSettings.address).replace(/\n/g, " ");
  const companyAddressLine = locale === "th" 
    ? "อาคาร The 1960 Bldg., " + schoolAddress
    : "The 1960 Bldg., " + schoolAddress;
  
  return `<footer class="site-footer">
    <div class="footer-top">
      <div class="footer-links">
        <a href="${localizedPath("/admissions/", locale)}">${l.ctaApply}</a>
        <a href="${localizedPath("/parents/", locale)}">${l.portal}</a>
        <a href="${localizedPath("/visit/", locale)}">${l.ctaTour}</a>
        <a href="${localizedPath("/privacy/", locale)}">${locale === "th" ? "ประกาศความเป็นส่วนตัว" : locale === "en" ? "Privacy Policy" : "隐私声明"}</a>
      </div>
    </div>
    <div class="footer-grid">
      <div class="footer-col">
        <img src="/assets/images/logo-white.png" loading="lazy" alt="Somkidvittaya School" width="55" height="55" style="height: 55px; width: auto; margin-bottom: 15px;">
        <strong>${locale === "th" ? "โรงเรียนสมคิดวิทยา" : locale === "zh" ? "somkidvittaya学校" : "Somkidvittaya School"}</strong>
        <p>${escapeHtml(schoolAddress)}<br>Tel: <a href="tel:${siteSettings.phone.replace(/[^0-9+]/g, '')}">${escapeHtml(siteSettings.phone)}</a><br>Email: <a href="mailto:${siteSettings.email}">${escapeHtml(siteSettings.email)}</a></p>
        <div class="footer-social" style="margin-top: 20px;">
          <a href="${escapeHtml(siteSettings.facebook)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg></a>
          <a href="${escapeHtml(siteSettings.instagram)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg></a>
          ${siteSettings.youtube ? `<a href="${escapeHtml(siteSettings.youtube)}" target="_blank" rel="noopener noreferrer" aria-label="YouTube"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon></svg></a>` : ''}
          ${siteSettings.tiktok ? `<a href="${escapeHtml(siteSettings.tiktok)}" target="_blank" rel="noopener noreferrer" aria-label="TikTok"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"></path></svg></a>` : ''}
          ${siteSettings.line ? `<a href="https://line.me/R/ti/p/${siteSettings.line.startsWith('@') ? siteSettings.line : '@' + siteSettings.line}" target="_blank" rel="noopener noreferrer" aria-label="LINE"><svg width="22" height="22" viewBox="0 0 320 320" stroke="none"><circle cx="160" cy="160" r="150" fill="currentColor" /><path fill="var(--sv-deep)" d="M266.66,144.92c0-47.74-47.86-86.58-106.69-86.58S53.28,97.18,53.28,144.92c0,42.8,38,78.65,89.22,85.42,3.48.75,8.21,2.29,9.4,5.26,1.08,2.7.71,6.93.35,9.65,0,0-1.25,7.53-1.52,9.13-.47,2.7-2.15,10.55,9.24,5.76s61.44-36.18,83.82-61.95h0C259.25,181.24,266.66,164,266.66,144.92Z" /><path fill="currentColor" d="M231.16,172.49h-30a2,2,0,0,1-2-2v0h0V123.94h0v0a2,2,0,0,1,2-2h30a2,2,0,0,1,2,2v7.57a2,2,0,0,1-2,2H210.79v7.85h20.37a2,2,0,0,1,2,2V151a2,2,0,0,1-2,2H210.79v7.86h20.37a2,2,0,0,1,2,2v7.56A2,2,0,0,1,231.16,172.49Z"/><path fill="currentColor" d="M120.29,172.49a2,2,0,0,0,2-2v-7.56a2,2,0,0,0-2-2H99.92v-37a2,2,0,0,0-2-2H90.32a2,2,0,0,0-2,2v46.53h0v0a2,2,0,0,0,2,2h30Z"/><rect fill="currentColor" x="128.73" y="121.85" width="11.64" height="50.64" rx="2.04"/><path fill="currentColor" d="M189.84,121.85h-7.56a2,2,0,0,0-2,2v27.66l-21.3-28.77a1.2,1.2,0,0,0-.17-.21v0l-.12-.12,0,0-.11-.09-.06,0-.11-.08-.06,0-.11-.06-.07,0-.11,0-.07,0-.12,0-.08,0-.12,0h-.08l-.11,0h-7.71a2,2,0,0,0-2,2v46.56a2,2,0,0,0,2,2h7.57a2,2,0,0,0,2-2V142.81l21.33,28.8a2,2,0,0,0,.52.52h0l.12.08.06,0,.1.05.1,0,.07,0,.14,0h0a2.42,2.42,0,0,0,.54.07h7.52a2,2,0,0,0,2-2V123.89A2,2,0,0,0,189.84,121.85Z"/></svg></a>` : ''}
        </div>
      </div>
      <div class="footer-col">
        <a href="https://siritham.com" target="_blank" rel="noopener noreferrer">
          <img src="/assets/images/siritham-logo.png" loading="lazy" alt="Siritham Co., Ltd." width="120" height="55" style="height: 55px; width: auto; margin-bottom: 15px;">
        </a>
        <strong>${locale === "th" ? "บริษัท ศิริธรรม จำกัด" : locale === "zh" ? "Siritham 有限公司" : "Siritham Co., Ltd."}</strong>
        <p>${companyAddressLine}<br>Email: <a href="mailto:mail@siritham.com">mail@siritham.com</a></p>
      </div>
    </div>
    
    <div class="footer-bottom" style="position: relative; z-index: 2; padding: 20px 20px 30px; width: min(100%, var(--max)); margin: 0 auto; border-top: 1px solid rgba(255,255,255,0.05); margin-top: 20px;">
      <p class="copyright" style="font-size: 0.75rem; letter-spacing: 0.5px; text-transform: uppercase; color: rgba(255,255,255,0.5); margin: 0;">COPYRIGHT © SIRITHAM CO., LTD. ALL RIGHTS RESERVED.</p>
    </div>
    
    <div class="footer-giant-graphic">
      <img src="/assets/images/sv-graphic.png" loading="lazy" alt="" aria-hidden="true" width="500" height="500">
    </div>
  </footer>
  <div class="mobile-cta">${button(locale === "th" ? "โทร" : locale === "en" ? "Call" : "电话", `tel:${siteSettings.phone.replace(/[^0-9+]/g, '')}`, "ghost")}${button(l.ctaApply, localizedPath("/admissions/apply/", locale), "primary")}${button(l.ctaTour, localizedPath("/visit/", locale), "secondary")}</div>`;
}

function hero(page, locale) {
  const l = locales[locale];
  const feature = locale === "th"
    ? ["Bilingual Program", "Active Learning", "PBL", "AI Integration"]
    : locale === "en"
      ? ["Bilingual Program", "Active Learning", "PBL", "AI Integration"]
      : ["双语课程", "主动学习", "项目式学习", "AI 应用"];

  const isHome = page.id === "home";
  const heroVideoUrls = {
    desktop: videoAssetPath("hero-desktop.mp4"),
    laptop: videoAssetPath("hero-laptop.mp4"),
    tablet: videoAssetPath("hero-tablet.mp4"),
    mobile: videoAssetPath("hero-mobile.mp4")
  };
  const slides = [
    heroVideoUrls.desktop,
    assetPath("real-1.jpg"),
    assetPath("real-2.jpg"),
    assetPath("real-3.jpg"),
    assetPath("real-4.jpg"),
    assetPath("real-5.jpg"),
    assetPath("real-6.jpg")
  ];
  const heroImage = assetPath(pageImage(page, locale), "real-1.jpg");
  
  const slidesHtml = isHome 
    ? slides.map((src, i) => {
        const cls = `hero-bg ${i === 0 ? 'hero-bg-video active' : ''}`;
        const loading = i === 1 ? 'fetchpriority="high"' : 'loading="lazy" fetchpriority="low"';
        return i === 0
          ? `<video class="${cls}" muted playsinline autoplay preload="metadata" poster="${assetPath("real-1.jpg")}" aria-hidden="true" data-src-desktop="${heroVideoUrls.desktop}" data-src-laptop="${heroVideoUrls.laptop}" data-src-tablet="${heroVideoUrls.tablet}" data-src-mobile="${heroVideoUrls.mobile}"></video>`
          : `<img src="${src}" class="${cls}"${focalStyle(src)} alt="" aria-hidden="true" width="1920" height="1080" ${loading}>`;
      }).join("")
    : `<img src="${heroImage}" class="hero-bg active"${focalStyle(heroImage)} alt="" aria-hidden="true" width="1920" height="1080" fetchpriority="high">`;

  return `<section class="hero ${isHome ? "home" : ""}" ${isHome ? `data-slides='${JSON.stringify(slides)}'` : ""}>
    ${slidesHtml}
    <div class="hero-content">
      <div class="hero-copy">
        <p class="eyebrow">${escapeHtml(t(page, "eyebrow", locale))}</p>
        <h1>${escapeHtml(t(page, "title", locale))}</h1>
        <p class="lead">${escapeHtml(t(page, "summary", locale))}</p>
        ${page.type !== 'success' && page.type !== 'visit' ? `<div class="hero-actions">${button(l.ctaTour, localizedPath("/visit/", locale), "primary")}${button(l.ctaApply, localizedPath("/admissions/apply/", locale), "secondary")}${button(l.ctaGuide, localizedPath("/academics/", locale), "ghost inverse")}</div>` : ""}
        ${isHome ? `<div class="slider-controls">
          <span class="slider-indicator">01 / 0${slides.length}</span>
          <button class="slider-arrow prev" type="button" aria-label="${locale === "th" ? "ภาพก่อนหน้า" : locale === "en" ? "Previous slide" : "上一张"}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></button>
          <button class="slider-pause" type="button" aria-label="${locale === "th" ? "หยุดสไลด์ชั่วคราว" : locale === "en" ? "Pause slideshow" : "暂停轮播"}"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg></button>
          <button class="slider-arrow next" type="button" aria-label="${locale === "th" ? "ภาพถัดไป" : locale === "en" ? "Next slide" : "下一张"}"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg></button>
        </div>` : ""}
      </div>
      ${page.type !== 'success' ? `<aside class="hero-index" aria-label="Program highlights">
        ${feature.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}
      </aside>` : ""}
    </div>
  </section>`;
}

function stats(locale) {
  return `<section class="stats" aria-label="School highlights">${globals.stats.map(([n, th, en, zh]) => {
    let numStr = typeof n === "object" ? (locale === "th" ? n.th : locale === "en" ? n.en : n.zh) : n;
    const numMatch = String(numStr).match(/^(\d+)(.*)$/);
    const num = numMatch ? numMatch[1] : numStr;
    const suffix = numMatch ? numMatch[2] : "";
    const numFmt = !isNaN(Number(num)) ? Number(num).toLocaleString("en-US") : num;
    return `<div><strong><span class="counter" data-target="${num}">${numFmt}</span>${suffix}</strong><span>${escapeHtml(locale === "th" ? th : locale === "en" ? en : zh)}</span></div>`;
  }).join("")}</section>`;
}

function quickLinks(locale) {
  const heading = locale === "th" ? "เริ่มจากสิ่งที่คุณต้องการ" : locale === "en" ? "Start with What You Need" : "从您的需求开始";
  const icons = [
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`,
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`
  ];
  return `<div class="floating-quick-links">
    ${globals.quickLinks[locale].map(([title, body, href], i) => `<a class="quick-link-box" href="${localizedPath(href, locale)}">
      ${icons[i]}
      <strong>${escapeHtml(title)}</strong>
      <span>${escapeHtml(body)}</span>
    </a>`).join("")}
    <a class="quick-link-box" href="${localizedPath('/contact/', locale)}">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
      <strong>${locale === "th" ? "ติดต่อสอบถาม" : locale === "en" ? "Contact Us" : "联系我们"}</strong>
      <span>${locale === "th" ? "สอบถามข้อมูลเพิ่มเติม" : locale === "en" ? "Get in touch with us" : "获取更多信息"}</span>
    </a>
  </div>`;
}

function renderFormattedBody(rawText, extraStyle = '') {
  const text = String(rawText || '');
  if (!text.includes('\n')) {
    return `<p${extraStyle}>${escapeHtml(text)}</p>`;
  }
  const blocks = text.split(/\n\n+/);
  return blocks.map((block) => {
    const lines = block.split('\n');
    if (lines.every((l) => l.trim().startsWith('- '))) {
      return `<ul class="privacy-list">${lines.map((l) => `<li>${escapeHtml(l.trim().slice(2))}</li>`).join('')}</ul>`;
    }
    if (lines.some((l) => l.trim().startsWith('- '))) {
      const out = [];
      let listBuf = [];
      const flush = () => {
        if (listBuf.length > 0) {
          out.push(`<ul class="privacy-list">${listBuf.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`);
          listBuf = [];
        }
      };
      for (const l of lines) {
        if (l.trim().startsWith('- ')) {
          listBuf.push(l.trim().slice(2));
        } else {
          flush();
          if (l.trim()) out.push(`<p${extraStyle}>${escapeHtml(l)}</p>`);
        }
      }
      flush();
      return out.join('');
    }
    return `<p${extraStyle}>${lines.map((l) => escapeHtml(l)).join('<br>')}</p>`;
  }).join('');
}

function textSections(page, locale) {
  const rawSections = page.sections?.[locale] || page.sections?.th || page.sections;
  const sections = Array.isArray(rawSections) ? rawSections : [];
  if (sections.length === 0) return "";
  const eyebrowText = page.eyebrow?.[locale] || page.eyebrow?.th || page.eyebrow || (locale === "th" ? "รายละเอียด" : locale === "en" ? "Details" : "详情");
  
  const chart = page.chart?.[locale] || page.chart?.th || page.chart;
  let chartHtml = "";
  
  if (chart && chart.data && chart.data.length > 0) {
    const total = chart.data.reduce((sum, item) => sum + item.value, 0);
    let currentOffset = 0;
    const radius = 15.9155;
    
    // Calculate sizes and cumulative sizes for layering
    const sizes = chart.data.map(item => (item.value / total) * 100);
    const cumulatives = [];
    let currentSum = 0;
    for (let i = 0; i < sizes.length; i++) {
      currentSum += sizes[i];
      cumulatives.push(currentSum);
    }
    
    const pathsArray = [];
    // Render in reverse so the largest cumulative (100%) is at the bottom (rendered first)
    for (let i = chart.data.length - 1; i >= 0; i--) {
      const item = chart.data[i];
      const length = cumulatives[i];
      const strokeDasharray = `${length} ${100 - length}`;
      pathsArray.push(`<circle cx="21" cy="21" r="${radius}" fill="transparent" stroke="${item.color}" stroke-width="8" stroke-dasharray="${strokeDasharray}" stroke-dashoffset="0" class="chart-segment" style="animation-delay: ${i * 0.15}s" />`);
    }
    const paths = pathsArray.join("");

    chartHtml = `
      <div class="chart-container" data-animate="fade-in">
        <div class="donut-wrapper">
          <svg viewBox="0 0 42 42" class="donut-chart">
            <circle cx="21" cy="21" r="${radius}" fill="transparent" stroke="rgba(0,0,0,0.05)" stroke-width="8" />
            ${paths}
          </svg>
          <div class="donut-center">
            <strong><span class="counter" data-target="100">0</span>%</strong>
          </div>
        </div>
        <div class="chart-legend">
          <h3>${escapeHtml(chart.title)}</h3>
          ${chart.data.map(item => `
            <div class="legend-item">
              <span class="legend-color" style="background: ${item.color};"></span>
              <span class="legend-label">${escapeHtml(item.label)}</span>
              <strong class="legend-value" style="color: ${item.color};">${item.value}%</strong>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  let contentHtml = "";
  
  if (chartHtml && sections.length > 0) {
    const featuredSection = sections[0];
    const restSections = sections.slice(1);
    
    contentHtml = `
      <div class="featured-program-card">
        <div class="text-item featured-text" style="animation: none; transform: none; opacity: 1;">
          <div class="text-item-header">
            ${featuredSection.icon ? `<div class="icon-wrapper"><i data-feather="${featuredSection.icon}"></i></div>` : ""}
            <h3 style="font-size: 1.8rem; margin: 0; color: var(--sv-deep);">${escapeHtml(featuredSection.title || featuredSection[0])}</h3>
          </div>
          <p style="font-size: 1.15rem; margin-top: 16px; color: var(--muted); line-height: 1.7;">${escapeHtml(featuredSection.body || featuredSection[1])}</p>
        </div>
        ${chartHtml}
      </div>
      
      ${restSections.length > 0 ? `
        <div class="secondary-grid">
          ${restSections.map((sec, i) => `
            <div class="text-item" style="animation-delay: ${(i+1) * 0.1}s;">
              <div class="text-item-header">
                ${sec.icon ? `<div class="icon-wrapper"><i data-feather="${sec.icon}"></i></div>` : ""}
                <h3 style="margin: 0; color: var(--sv-deep);">${escapeHtml(sec.title || sec[0])}</h3>
              </div>
              ${renderFormattedBody(sec.body || sec[1], ' style="margin-top: 12px; color: var(--muted); line-height: 1.7; flex-grow: 1;"')}
            </div>
          `).join("")}
        </div>
      ` : ""}
    `;
  } else {
    contentHtml = `
      <div class="text-list ${sections.length === 1 ? 'cards-grid-1' : (sections.length === 2 ? 'cards-grid-2' : 'secondary-grid')}">
        ${sections.map((sec, i) => `
          <div class="text-item" style="animation-delay: ${i * 0.1}s;">
            <div class="text-item-header">
              ${sec.icon ? `<div class="icon-wrapper"><i data-feather="${sec.icon}"></i></div>` : ""}
              <h3 style="margin: 0; color: var(--sv-deep);">${escapeHtml(sec.title || sec[0])}</h3>
            </div>
            ${renderFormattedBody(sec.body || sec[1], ' style="margin-top: 12px; color: var(--muted); line-height: 1.7;"')}
          </div>
        `).join("")}
      </div>
    `;
  }

  return `<section class="section curriculum-section" data-animate="fade-up">
    <div class="section-heading">
      <p class="eyebrow">${escapeHtml(eyebrowText)}</p>
      <h2>${escapeHtml(t(page, "title", locale))}</h2>
    </div>
    ${contentHtml}
  </section>`;
}

function programCards(locale) {
  return `<section class="section" data-animate="fade-up"><div class="section-heading"><p class="eyebrow">Academics</p><h2>${locale === "th" ? "เลือกดูหลักสูตรตามช่วงวัย" : locale === "en" ? "Explore by Program" : "按学段了解课程"}</h2></div><div class="card-grid programs-grid reveal-stagger" data-animate="reveal-stagger">${globals.programCards[locale].map(([title, body, href, image]) => `<a class="program-card" href="${localizedPath(href, locale)}">
  <div class="program-card-img"><img src="${assetPath(image)}"${focalStyle(image)} alt="${escapeHtml(title)}" loading="lazy" width="600" height="400"></div>
  <div class="program-card-content">
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(body)}</p>
    <span>${locale === 'th' ? 'ดูรายละเอียด →' : locale === 'zh' ? '了解更多 →' : 'Learn More →'}</span>
  </div>
</a>`).join("")}</div></section>`;
}

function admissions(locale) {
  const cta = button(locale === 'th' ? 'ดูโครงสร้างค่าธรรมเนียม' : locale === 'zh' ? '查看学费' : 'View Tuition & Fees', localizedPath("/admissions/fees/", locale), "secondary");
  return `<section class="section"><div class="section-heading"><p class="eyebrow">Admissions</p><h2>${locale === 'th' ? 'สมัครง่ายใน 4 ขั้นตอน' : locale === 'zh' ? '四步完成申请' : 'Apply in Four Steps'}</h2></div><div class="steps">${globals.admissionsSteps[locale].map((s, i) => `<div><strong>${i + 1}</strong><span>${escapeHtml(s)}</span></div>`).join("")}</div><div style="margin-top: 40px; text-align: center;">${cta}</div></section>${formSection(locale, "admissions-inquiry")}`;
}

function fees(locale) {
  const heads = globals.fees[locale].heads;
  const rows = globals.fees[locale].rows;
  return `<section class="section"><div class="table-wrap"><table><thead><tr>${heads.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr><td>${escapeHtml(r)}</td><td>${locale === "th" ? "รออัปเดตจากฝ่ายทะเบียน" : locale === "zh" ? "待招生办更新" : "To be updated by Admissions"}</td><td>${locale === "th" ? "โปรดติดต่อโรงเรียนเพื่อข้อมูลล่าสุด" : locale === "zh" ? "请联系学校获取最新信息。" : "Please contact the school for the latest information."}</td></tr>`).join("")}</tbody></table></div></section>`;
}

function faq(locale) {
  return `<section class="section faq-list">${globals.faq[locale].map(([q, a], i) => `<article class="faq-item${i === 0 ? " is-open" : ""}" data-faq-item><button data-faq-trigger aria-expanded="${i === 0 ? "true" : "false"}">${escapeHtml(q)}<span>+</span></button><div class="faq-panel" data-faq-panel><div><p>${escapeHtml(a)}</p></div></div></article>`).join("")}</section>`;
}

function getMergedNews(locale) {
  const dynamicItems = Array.isArray(dynamicData.news) ? dynamicData.news : [];
  const staticItems = (globals.news[locale] || []).map((arr, idx) => ({
    id: 'static-' + idx,
    title_th: arr[0],
    title_en: (globals.news.en && globals.news.en[idx] ? globals.news.en[idx][0] : arr[0]),
    title_zh: (globals.news.zh && globals.news.zh[idx] ? globals.news.zh[idx][0] : arr[0]),
    content_th: arr[2],
    content_en: (globals.news.en && globals.news.en[idx] ? globals.news.en[idx][2] : arr[2]),
    content_zh: (globals.news.zh && globals.news.zh[idx] ? globals.news.zh[idx][2] : arr[2]),
    cover_image_url: assetPath(arr[3], 'real-4.jpg'),
    published_at: new Date(Date.now() - (idx + 1) * 86400000 * 7).toISOString()
  }));

  const merged = [...dynamicItems];
  for (const s of staticItems) {
    if (merged.length >= 6) break;
    if (!merged.some(m => m.id === s.id || m.title_th === s.title_th)) {
      merged.push(s);
    }
  }
  return merged;
}

function news(locale) {
  const items = getMergedNews(locale);
  const featured = items[0] || {
    id: 'empty',
    title_th: 'ข่าวสารและกิจกรรม',
    title_en: 'News & Updates',
    title_zh: '最新动态',
    content_th: 'ติดตามข่าวสารและกิจกรรมจากทางโรงเรียน',
    content_en: 'Follow the latest school news and activities.',
    content_zh: '关注学校最新新闻和活动。',
    cover_image_url: assetPath('', 'real-4.jpg'),
    published_at: new Date().toISOString()
  };
  const listItems = items.slice(1, 4); // show next 3

  // Try to find album collage for featured
  let collageHtml = '';
  if (featured.album_id) {
     const album = (dynamicData.albums || []).find(a => a.id === featured.album_id);
     const sortedPhotos = sortAlbumPhotos(album?.album_photos);
     if (sortedPhotos.length > 0) {
        const photos = sortedPhotos.slice(0, 3); // take up to 3 photos
        const viewAlbumLabel = locale === "th"
          ? "ดูรูปภาพทั้งหมดในอัลบั้ม →"
          : locale === "zh"
            ? "查看相册中的所有照片 →"
            : "View all photos in album →";
        collageHtml = `<div class="news-collage" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 15px;">
           ${photos.map(p => `<img src="${escapeHtml(p.image_url || p.photo_url)}" alt="${escapeHtml(pickLocale(p, 'caption', locale) || 'Album photo')}" loading="lazy" width="400" height="300" style="width:100%; height:auto; aspect-ratio:4/3; object-fit:cover; border-radius:8px;">`).join('')}
        </div>
        <div style="margin-top: 10px; font-size: 0.85rem; color: var(--sv-gold);"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg> ${viewAlbumLabel}</div>`;
     }
  }

  const featuredTitle = pickLocale(featured, 'title', locale);
  const featuredSnippet = pickLocale(featured, 'excerpt', locale) || pickLocale(featured, 'content', locale);
  const featuredDate = formatDate(featured.published_at || featured.created_at, locale, { month: 'short', day: 'numeric' });

  return `<section class="section" data-animate="fade-up">
    <div class="section-heading">
      <p class="eyebrow">News & Updates</p>
      <h2>${locale === "th" ? "ข่าวสารและกิจกรรม" : locale === "en" ? "Latest Announcements" : "最新动态"}</h2>
    </div>
    <div class="news-board">
      <div class="news-featured" data-news-id="${escapeHtml(featured.id || '')}" data-news-slug="${escapeHtml(featured.slug || '')}" role="button" tabindex="0" style="position: relative; display: block; min-height: 380px;">
        <img src="${escapeHtml(featured.cover_image_url || assetPath('', 'real-4.jpg'))}" alt="${escapeHtml(featuredTitle)}" width="800" height="500" loading="lazy" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; z-index: 1; margin: 0;">
        <div class="news-featured-content" style="position: absolute; bottom: 0; left: 0; width: 100%; z-index: 2; padding: 60px 30px 30px; background: linear-gradient(to top, rgba(9, 27, 48, 0.95) 0%, rgba(9, 27, 48, 0.6) 60%, transparent 100%); display: flex; flex-direction: column; justify-content: flex-end;">
          <span style="font-size: 0.8rem; font-weight: 700; color: var(--sv-gold); letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">${escapeHtml(featuredDate)}</span>
          <h3 style="margin: 0 0 10px 0; color: #ffffff; font-size: 1.5rem;">${escapeHtml(featuredTitle)}</h3>
          <p style="font-size: 0.95rem; color: rgba(255,255,255,0.8); margin-bottom: 0;">${escapeHtml(featuredSnippet.substring(0, 100))}${featuredSnippet.length > 100 ? '...' : ''}</p>
          ${collageHtml}
        </div>
      </div>
      <div class="news-list">
        ${listItems.length > 0 ? listItems.map((item) => `<div class="news-row" data-news-id="${escapeHtml(item.id || '')}" data-news-slug="${escapeHtml(item.slug || '')}" role="button" tabindex="0">
          <div class="news-date">${escapeHtml(formatDate(item.published_at || item.created_at, locale, { month: 'short', day: 'numeric' }))}</div>
          <div class="news-title">${escapeHtml(pickLocale(item, 'title', locale))}</div>
        </div>`).join("") : ""}
        <a href="${localizedPath("/news/", locale)}" class="news-row news-more-link" style="margin-top: auto; border: none;">
          <div class="news-title" style="color: var(--sv-crimson); font-weight: 700;">${locales[locale].readMore} &rarr;</div>
        </a>
      </div>
    </div>
  </section>`;
}

function newsArchive(locale) {
  const items = getMergedNews(locale);

  const renderCard = (item) => {
    const title = pickLocale(item, 'title', locale);
    const snippet = pickLocale(item, 'excerpt', locale) || pickLocale(item, 'content', locale);
    const date = formatDate(item.published_at || item.created_at, locale, { year: 'numeric', month: 'short', day: 'numeric' });
    const cover = item.cover_image_url || assetPath('', 'real-4.jpg');

    return `<article class="news-card" data-news-id="${escapeHtml(item.id || '')}" data-news-slug="${escapeHtml(item.slug || '')}" role="button" tabindex="0">
      <div class="news-card-img">
        <img src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" loading="lazy" width="600" height="380">
        <span class="news-card-date">${escapeHtml(date)}</span>
      </div>
      <div class="news-card-body">
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(snippet.substring(0, 120))}${snippet.length > 120 ? '...' : ''}</p>
        <div class="news-card-action">
          <span class="news-read-btn">${locale === 'th' ? 'อ่านข่าวฉบับเต็ม' : locale === 'zh' ? '阅读全文' : 'Read full story'} &rarr;</span>
        </div>
      </div>
    </article>`;
  };

  return `<section class="section news-archive-section" data-animate="fade-up">
    <div class="section-heading">
      <p class="eyebrow">${locale === 'th' ? 'ข่าวสารล่าสุด' : locale === 'zh' ? '最新动态' : 'Latest Announcements'}</p>
      <h2>${locale === 'th' ? 'บทความ ข่าวประชาสัมพันธ์ และกิจกรรมทั้งหมด' : locale === 'zh' ? '学校新闻、公告与精彩活动' : 'All News, Announcements & Activities'}</h2>
    </div>
    <div class="news-grid">
      ${items.map(renderCard).join('')}
    </div>
  </section>`;
}

function parents(page, locale) {
  const now = new Date();
  const currentMonthEvents = dynamicData.calendar ? dynamicData.calendar.filter(e => new Date(e.start_date).getMonth() === now.getMonth()).slice(0, 3) : [];
  
  const calendarTitle = locale === "th" 
    ? now.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })
    : locale === "zh"
      ? now.toLocaleDateString('zh-CN', { month: 'long', year: 'numeric' })
      : now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  
  const eventsHtml = currentMonthEvents.length > 0 
    ? currentMonthEvents.map(e => `<span>${escapeHtml(pickLocale(e, 'title', locale))}</span>`).join("")
    : (locale === "th" ? "<span>ไม่มีกิจกรรมในเดือนนี้</span>" : locale === "zh" ? "<span>本月暂无活动</span>" : "<span>No events this month</span>");

  return `<section class="section split">
    <div><p class="eyebrow">SV Portal</p><h2>${locale === "th" ? "ทุกข้อมูลสำคัญในที่เดียว" : locale === "en" ? "Everything Important in One Place" : "重要信息集中一处"}</h2><p>${locale === "th" ? "ใช้สำหรับประกาศ เอกสาร ปฏิทินกิจกรรม และทางเข้า SV Portal ระบบภายในของโรงเรียน" : locale === "en" ? "Notices, downloads, activity calendar, and a direct link to the school SV Portal." : "用于公告、下载、活动日历以及进入学校 SV Portal。"}</p>${button(locales[locale].portal, portalUrl, "primary")}</div>
    <div class="mini-calendar"><strong>${escapeHtml(calendarTitle)}</strong>${eventsHtml}</div>
  </section>${textSections(page, locale)}`;
}

function life(page, locale) {
  const cardsHtml = globals.lifeCards[locale] ? 
    `<div class="card-grid">${globals.lifeCards[locale].map(([title, body]) => 
      `<article class="info-card"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p></article>`
    ).join("")}</div>` : '';

  return `<section class="section">
            ${cardsHtml}
          </section>
          ${textSections(page, locale)}`;
}

function formSection(locale, name = "contact") {
  const l = locales[locale];
  return `<section class="section form-section"><div><p class="eyebrow">${locale === "th" ? "ส่งข้อความ" : locale === "en" ? "Send Inquiry" : "发送咨询"}</p><h2>${locale === "th" ? "ให้ทีมโรงเรียนติดต่อกลับ" : locale === "en" ? "Have Our Team Contact You" : "让学校团队联系您"}</h2></div><form name="${name}" method="POST" data-netlify="true" netlify-honeypot="bot-field" data-netlify-recaptcha="true" action="${localizedPath('/success/', locale)}" netlify>
    <p class="visually-hidden" style="opacity:0;position:absolute;z-index:-1;height:1px;width:1px;overflow:hidden;pointer-events:none;"><label>Don't fill this out: <input name="bot-field" tabindex="-1" aria-hidden="true"></label></p>
    <input type="hidden" name="form-name" value="${name}">
    <div><label for="${name}-name">${l.formName}</label><input id="${name}-name" name="name" required autocomplete="name"></div>
    <div><label for="${name}-phone">${l.formPhone}</label><input id="${name}-phone" name="phone" required autocomplete="tel"></div>
    <div><label for="${name}-email">${l.formEmail}</label><input id="${name}-email" name="email" type="email" autocomplete="email"></div>
    <div><label for="${name}-level">${l.formLevel}</label><select id="${name}-level" name="level">${locale === 'th' ? '<option>Pre-Prep School (เตรียมอนุบาล 1.5 ปี+)</option><option>Prep School (ปฐมวัย)</option><option>ประถมศึกษา</option>' : locale === 'zh' ? '<option>Pre-Prep School (幼儿预备班 1.5岁+)</option><option>Prep School (幼儿园)</option><option>小学</option>' : '<option>Pre-Prep School (1.5+ years)</option><option>Prep School</option><option>Primary</option>'}</select></div>
    <div class="full"><label for="${name}-message">${l.formMessage}</label><textarea id="${name}-message" name="message" rows="4"></textarea></div>
    <div class="form-pdpa"><label class="form-pdpa-label" for="${name}-pdpa"><input type="checkbox" id="${name}-pdpa" name="pdpa_consent" required><span>${locale === "th" ? `ข้าพเจ้ายินยอมให้โรงเรียนสมคิดวิทยาเก็บรวบรวมและใช้ข้อมูลส่วนบุคคลตาม <a href="${localizedPath('/privacy/', locale)}" target="_blank" rel="noopener noreferrer">ประกาศความเป็นส่วนตัว (PDPA)</a>` : locale === "zh" ? `我同意 somkidvittaya学校 根据 <a href="${localizedPath('/privacy/', locale)}" target="_blank" rel="noopener noreferrer">隐私声明（PDPA）</a> 收集和使用我的个人数据` : `I consent to Somkidvittaya School collecting and processing my personal data in accordance with the <a href="${localizedPath('/privacy/', locale)}" target="_blank" rel="noopener noreferrer">Privacy Notice (PDPA)</a>`}</span></label></div>
    <div data-netlify-recaptcha="true"></div>
    <button class="button primary" type="submit">${l.submit}</button>
  </form></section>`;
}

function schoolVisitSection(locale) {
  const isEn = locale === "en";
  const isZh = locale === "zh";
  const tx = {
    step1: isEn ? "1. Select Date & Session" : isZh ? "1. 选择参观日期与时段" : "1. เลือกวันและรอบเวลา",
    step2: isEn ? "2. Family Information" : isZh ? "2. 填写家庭信息" : "2. ข้อมูลผู้ปกครองและนักเรียน",
    sessionTitle: isEn ? "Available Sessions" : isZh ? "可选时段" : "รอบเวลาที่เปิดรับ",
    parentName: isEn ? "Parent / Guardian Name *" : isZh ? "家长姓名 *" : "ชื่อ-นามสกุลผู้ปกครอง *",
    phone: isEn ? "Phone Number *" : isZh ? "联系电话 *" : "เบอร์โทรศัพท์ *",
    email: isEn ? "Email (for calendar confirmation)" : isZh ? "电子邮箱（接收日历确认）" : "อีเมล (สำหรับรับใบยืนยันและปฏิทิน)",
    lineId: isEn ? "LINE ID (optional)" : isZh ? "LINE ID（选填）" : "LINE ID (ถ้ามี)",
    studentName: isEn ? "Child's Name / Nickname" : isZh ? "孩子姓名 / 昵称" : "ชื่อหรือชื่อเล่นน้อง",
    ageGrade: isEn ? "Current Age / Grade" : isZh ? "年龄 / 当前年级" : "อายุ / ระดับชั้นปัจจุบัน",
    level: isEn ? "Programme of Interest" : isZh ? "意向学段" : "ระดับชั้นที่สนใจ",
    guests: isEn ? "Number of Visitors" : isZh ? "参观人数" : "จำนวนผู้เข้าชม (ท่าน)",
    notes: isEn ? "Questions or special requests" : isZh ? "备注或咨询事项" : "คำถามหรือความต้องการเพิ่มเติม",
    submit: isEn ? "Confirm School Visit" : isZh ? "确认预约参观" : "ยืนยันการนัดเยี่ยมชม",
    pdpa: isEn
      ? `I consent to Somkidvittaya School processing my data under the <a href="${localizedPath('/privacy/', locale)}" target="_blank" rel="noopener noreferrer">Privacy Notice (PDPA)</a>.`
      : isZh
      ? `我同意 Somkidvittaya School 依据 <a href="${localizedPath('/privacy/', locale)}" target="_blank" rel="noopener noreferrer">隐私声明 (PDPA)</a> 处理预约信息。`
      : `ข้าพเจ้ายินยอมให้โรงเรียนสมคิดวิทยาใช้ข้อมูลเพื่อนัดหมายเยี่ยมชมตาม <a href="${localizedPath('/privacy/', locale)}" target="_blank" rel="noopener noreferrer">ประกาศความเป็นส่วนตัว (PDPA)</a>`,
    levels: isEn
      ? [
          ["pre_k", "Pre-Prep School (1.5+ years)"],
          ["kindergarten", "Kindergarten (K.1 – K.3)"],
          ["primary", "Primary School (P.1 – P.6)"],
          ["other", "Other / Undecided"],
        ]
      : isZh
      ? [
          ["pre_k", "幼儿预备班 (1.5岁+)"],
          ["kindergarten", "幼儿园 (K.1 – K.3)"],
          ["primary", "小学部 (P.1 – P.6)"],
          ["other", "其他 / 待定"],
        ]
      : [
          ["pre_k", "เตรียมอนุบาล (Pre-Prep 1.5 ปี+)"],
          ["kindergarten", "อนุบาล (อ.1 – อ.3)"],
          ["primary", "ประถมศึกษา (ป.1 – ป.6)"],
          ["other", "อื่น ๆ / ยังไม่ระบุ"],
        ],
    infoNote: isEn
      ? "Campus tours last approximately 60–90 minutes and are open on school days (Monday – Friday, excluding public holidays)."
      : isZh
      ? "每次校园参观约需 60–90 分钟，开放时间为周一至周五（节假日除外）。"
      : "ใช้เวลาเยี่ยมชมประมาณ 60–90 นาที เปิดรับในวันจันทร์–ศุกร์ (เว้นวันหยุดนักขัตฤกษ์และวันหยุดโรงเรียน)",
  };

  return `<style>
    .sv-visit-wrap { max-width: 1080px; margin: 0 auto; }
    .sv-visit-note { font-size: 14px; color: #52524c; margin: 0 0 28px; padding-left: 14px; border-left: 2.5px solid #173d66; }
    .sv-visit-grid { display: grid; grid-template-columns: 1fr 1.15fr; gap: 32px; align-items: start; }
    @media (max-width: 860px) { .sv-visit-grid { grid-template-columns: 1fr; gap: 24px; } }
    .sv-visit-card { background: #ffffff; border: 1px solid rgba(23, 61, 102, 0.12); border-radius: 14px; padding: 26px; }
    .sv-visit-card h3 { margin: 0 0 18px; font-size: 17px; color: #173d66; font-weight: 700; }
    .sv-cal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
    .sv-cal-title { font-size: 15px; font-weight: 700; color: #173d66; }
    .sv-cal-nav { width: 34px; height: 34px; border-radius: 8px; border: 1px solid rgba(23, 61, 102, 0.16); background: #fff; color: #173d66; cursor: pointer; font-size: 16px; display: inline-flex; align-items: center; justify-content: center; }
    .sv-cal-nav:hover { background: #f4f3ee; }
    .sv-cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; text-align: center; }
    .sv-cal-dow { font-size: 11.5px; font-weight: 600; color: #84847c; padding: 4px 0; }
    .sv-cal-day { height: 38px; border-radius: 8px; border: 1px solid transparent; background: transparent; font-size: 13.5px; font-weight: 500; cursor: pointer; color: #1a202c; transition: background 120ms ease, border-color 120ms ease; }
    .sv-cal-day.open { background: #f7f6f1; border-color: rgba(23, 61, 102, 0.12); color: #173d66; font-weight: 600; }
    .sv-cal-day.open:hover { border-color: #173d66; background: #eeece4; }
    .sv-cal-day.selected { background: #6e0d22 !important; border-color: #6e0d22 !important; color: #ffffff !important; }
    .sv-cal-day.closed { color: #c4c4bc; cursor: not-allowed; }
    .sv-cal-status { font-size: 12px; color: #84847c; margin-top: 10px; min-height: 18px; }
    .sv-slots-wrap { margin-top: 22px; padding-top: 18px; border-top: 1px solid rgba(23, 61, 102, 0.1); }
    .sv-slots-wrap h4 { margin: 0 0 12px; font-size: 13.5px; font-weight: 700; color: #173d66; }
    .sv-slot-list { display: flex; flex-direction: column; gap: 8px; }
    .sv-slot-btn { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 12px 14px; border-radius: 10px; border: 1px solid rgba(23, 61, 102, 0.16); background: #fff; cursor: pointer; text-align: left; font-family: inherit; transition: border-color 140ms ease, background 140ms ease; }
    .sv-slot-btn:hover:not(:disabled) { border-color: #173d66; background: #faf9f6; }
    .sv-slot-btn.active { border-color: #6e0d22; background: rgba(110, 13, 34, 0.04); }
    .sv-slot-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .sv-slot-label { font-size: 14px; font-weight: 600; color: #173d66; }
    .sv-slot-meta { font-size: 12px; color: #6e0d22; font-weight: 600; }
    .sv-muted { font-size: 13px; color: #84847c; margin: 0; }
    .sv-selected-bar { padding: 11px 14px; border-radius: 10px; background: #f4f3ee; border: 1px solid rgba(23, 61, 102, 0.1); font-size: 13px; color: #52524c; margin-bottom: 18px; }
    .sv-selected-bar.has-selection { background: rgba(23, 61, 102, 0.06); border-color: rgba(23, 61, 102, 0.22); color: #173d66; font-weight: 600; }
    .sv-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media (max-width: 600px) { .sv-form-grid { grid-template-columns: 1fr; } }
    .sv-form-grid .full { grid-column: 1 / -1; }
    .sv-field label { display: block; font-size: 12.5px; font-weight: 600; color: #173d66; margin-bottom: 5px; }
    .sv-field input, .sv-field select, .sv-field textarea { width: 100%; padding: 10px 12px; border: 1px solid rgba(23, 61, 102, 0.2); border-radius: 8px; background: #fff; color: #1a202c; font-size: 16px; font-family: inherit; box-sizing: border-box; }
    @media (min-width: 769px) { .sv-field input, .sv-field select, .sv-field textarea { font-size: 14.5px; } }
    .sv-field input:focus, .sv-field select:focus, .sv-field textarea:focus { outline: none; border-color: #173d66; box-shadow: 0 0 0 3px rgba(23, 61, 102, 0.08); }
    .sv-error { color: #b91c1c; font-size: 13px; font-weight: 600; margin: 12px 0 0; min-height: 18px; }
    .sv-confirm-card { max-width: 560px; margin: 0 auto; background: #fff; border: 1px solid rgba(23, 61, 102, 0.14); border-top: 3px solid #6e0d22; border-radius: 14px; padding: 36px 28px; text-align: center; }
    .sv-confirm-code { display: inline-block; padding: 6px 14px; border-radius: 8px; background: #f4f3ee; color: #173d66; font-size: 13px; margin-bottom: 14px; }
    .sv-confirm-card h2 { margin: 0 0 8px; color: #173d66; font-size: 22px; }
    .sv-confirm-sub { margin: 0 0 24px; font-size: 14px; color: #52524c; }
    .sv-confirm-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; text-align: left; padding: 16px; background: #faf9f6; border-radius: 10px; border: 1px solid rgba(23, 61, 102, 0.08); margin-bottom: 24px; }
    .sv-confirm-meta span { display: block; font-size: 11.5px; color: #84847c; }
    .sv-confirm-meta strong { font-size: 14px; color: #173d66; }
    .sv-confirm-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; margin-bottom: 18px; }
    .sv-link-reset { background: none; border: none; color: #52524c; font-size: 13px; text-decoration: underline; cursor: pointer; font-family: inherit; }
  </style>
  <section class="section">
    <div id="sv-visit-app" class="sv-visit-wrap" data-locale="${locale}" data-api-base="https://sv-portal.somkidvittaya.ac.th">
      <div id="svVisitBookingPanel">
        <p class="sv-visit-note">${tx.infoNote}</p>
        <div class="sv-visit-grid">
          <div class="sv-visit-card">
            <h3>${tx.step1}</h3>
            <div class="sv-cal-head">
              <button type="button" id="svCalPrev" class="sv-cal-nav" aria-label="Previous month">&lsaquo;</button>
              <span id="svCalTitle" class="sv-cal-title"></span>
              <button type="button" id="svCalNext" class="sv-cal-nav" aria-label="Next month">&rsaquo;</button>
            </div>
            <div id="svCalGrid" class="sv-cal-grid"></div>
            <div id="svCalStatus" class="sv-cal-status"></div>
            <div class="sv-slots-wrap">
              <h4>${tx.sessionTitle}</h4>
              <div id="svSlotList" class="sv-slot-list"></div>
            </div>
          </div>

          <div class="sv-visit-card">
            <h3>${tx.step2}</h3>
            <div id="svSelectedSummary" class="sv-selected-bar"></div>
            <form id="svVisitForm" class="sv-form-grid">
              <div class="sv-field full">
                <label for="sv-parent-name">${tx.parentName}</label>
                <input id="sv-parent-name" name="parent_name" type="text" required autocomplete="name" />
              </div>
              <div class="sv-field">
                <label for="sv-phone">${tx.phone}</label>
                <input id="sv-phone" name="phone" type="tel" required autocomplete="tel" />
              </div>
              <div class="sv-field">
                <label for="sv-email">${tx.email}</label>
                <input id="sv-email" name="email" type="email" autocomplete="email" />
              </div>
              <div class="sv-field">
                <label for="sv-line">${tx.lineId}</label>
                <input id="sv-line" name="line_id" type="text" />
              </div>
              <div class="sv-field">
                <label for="sv-guests">${tx.guests}</label>
                <select id="sv-guests" name="guests_count">
                  <option value="1">1</option>
                  <option value="2" selected>2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5+</option>
                </select>
              </div>
              <div class="sv-field">
                <label for="sv-student">${tx.studentName}</label>
                <input id="sv-student" name="student_name" type="text" />
              </div>
              <div class="sv-field">
                <label for="sv-age">${tx.ageGrade}</label>
                <input id="sv-age" name="student_age_or_grade" type="text" />
              </div>
              <div class="sv-field full">
                <label for="sv-level">${tx.level}</label>
                <select id="sv-level" name="interested_level">
                  ${tx.levels.map(([v, lbl]) => `<option value="${v}">${escapeHtml(lbl)}</option>`).join("")}
                </select>
              </div>
              <div class="sv-field full">
                <label for="sv-notes">${tx.notes}</label>
                <textarea id="sv-notes" name="notes" rows="3"></textarea>
              </div>
              <div class="full form-pdpa">
                <label class="form-pdpa-label" for="sv-pdpa">
                  <input type="checkbox" id="sv-pdpa" required />
                  <span>${tx.pdpa}</span>
                </label>
              </div>
              <div class="full">
                <button id="svVisitSubmit" type="submit" class="button primary" style="width:100%;">${tx.submit}</button>
                <div id="svVisitError" class="sv-error" role="alert"></div>
              </div>
            </form>
          </div>
        </div>
      </div>
      <div id="svVisitSuccessPanel" style="display:none;"></div>
    </div>
  </section>`;
}

function contact(locale) {
  const l = locales[locale];
  return `<section class="section contact-grid">
    <div class="contact-card"><h2>${locale === "th" ? "ข้อมูลติดต่อ" : locale === "en" ? "Contact Information" : "联系方式"}</h2><p>${locale === "th" ? "โรงเรียนสมคิดวิทยา" : locale === "zh" ? "somkidvittaya学校" : "Somkidvittaya School"}<br>${escapeHtml(l.address || siteSettings.address).replace(/\n/g, "<br>")}<br>Tel: ${escapeHtml(siteSettings.phone)}<br>Email: ${escapeHtml(siteSettings.email)}${siteSettings.line ? `<br>LINE: ${escapeHtml(siteSettings.line)}` : ''}</p><div class="hero-actions">${button(locales[locale].ctaTour, localizedPath("/visit/", locale), "primary")}${button(locale === "th" ? "โทรหาเรา" : locale === "en" ? "Call Us" : "致电", `tel:${siteSettings.phone.replace(/[^0-9+]/g, '')}`, "secondary")}</div></div>
    <div class="map-wrapper" style="width: 100%; height: 100%; min-height: 400px; background: #e0e0e0; border-radius: 12px; overflow: hidden; box-shadow: var(--shadow);">
      <iframe title="Map to Somkidvittaya School Rayong" loading="lazy" style="width:100%; height:100%; border:0;" src="https://maps.google.com/maps?q=${encodeURIComponent('โรงเรียนสมคิดวิทยา')}&t=&z=16&ie=UTF8&iwloc=B&output=embed" allowfullscreen="" referrerpolicy="no-referrer-when-downgrade" sandbox="allow-scripts allow-same-origin allow-presentation"></iframe>
    </div>
  </section><div id="contact-form">${formSection(locale, "contact")}</div>`;
}

function directorQuote(locale) {
  const dQuote = locale === "th" ? "“ทุกความตั้งใจของเราในวันนี้ คือการสร้างสรรค์พื้นที่แห่งอนาคตที่ดีที่สุดให้กับลูกหลานของเรา เพราะความสำเร็จที่ยิ่งใหญ่ที่สุดของโรงเรียนสมคิดวิทยา คือการได้เห็นเด็ก ๆ เติบโตอย่างงดงามและมีความสุขในทุก ๆ วัน”" : locale === "en" ? "\"Every effort we make today is dedicated to creating the best future environment for our children. The greatest success of Somkidvittaya School is seeing our students grow beautifully and happily every single day.\"" : "“我们今天所付出的每一份努力，都是为了给孩子创造最好的未来空间。somkidvittaya学校最大的成功，就是看到孩子们每天都在美丽和快乐中成长。”";
  const dName = locale === "th" ? "นาย ณัฐวัฒน์ สงเคราะห์ธรรม" : locale === "en" ? "Mr. Nattawat Songkrotham" : "Nattawat Songkrotham 先生";
  const dTitle = locale === "th" ? "ผู้อำนวยการโรงเรียนสมคิดวิทยา" : locale === "en" ? "Director of Somkidvittaya School" : "somkidvittaya学校校长";
  const dCta = locale === "th" ? "อ่านสารจากผู้อำนวยการ" : locale === "en" ? "Read Director's Message" : "阅读校长致辞";

  const mQuote = locale === "th" ? "“เราเชื่อมั่นว่ารากฐานทางการศึกษาที่มีคุณภาพ ย่อมเกิดจากความพร้อมของ 'นิเวศทางการศึกษา' เราจึงให้ความสำคัญกับการเตรียมความพร้อมในทุกองค์ประกอบ เพื่อสนับสนุนการเรียนรู้และตอบโจทย์ในทุกความสนใจของเด็ก ๆ ทีมงาน SV ทุกคนมุ่งมั่นที่จะร่วมกันสร้างสรรค์นิเวศแห่งการเรียนรู้แห่งนี้ ให้พร้อมตอบรับทุกความต้องการ และผลักดันให้ก้าวต่อไปของนักเรียนมั่นคงที่สุด”" : locale === "en" ? "\"We believe that a high-quality educational foundation stems from a well-prepared 'Learning Ecosystem.' We prioritize readiness in every component to support learning and answer every child's interests. The entire SV team is dedicated to co-creating this ecosystem to propel our students' next steps with the utmost stability.\"" : "“我们坚信，高质量教育的基础源于完备的‘学习生态系统’。因此，我们重视所有要素的准备工作，以支持学习并满足孩子们的各种兴趣。SV全体团队致力于共同打造这个学习生态系统，准备好满足一切需求，并极力推动学生迈出最稳健的下一步。”";
  const mName = locale === "th" ? "นางสาว อติภา สุขศิริ" : locale === "en" ? "Miss Atipa Sooksiri" : "Atipa Sooksiri 女士";
  const mTitle = locale === "th" ? "ผู้จัดการโรงเรียนสมคิดวิทยา" : locale === "en" ? "School Manager" : "学校经理";
  const mCta = locale === "th" ? "อ่านสารจากผู้จัดการ" : locale === "en" ? "Read Manager's Message" : "阅读经理致辞";

  return `<section class="director-quote-section review-carousel-section" data-animate="fade-up" style="padding: 40px 0 60px 0; overflow: hidden; position: relative;">
    <div class="review-carousel-track" style="position: relative; width: 100%;">
      <!-- Director -->
      <div class="review-slide active" data-index="0">
        <div class="director-quote-container">
          <div class="director-image-wrapper">
            <picture>
              <source srcset="/assets/images/director.webp" type="image/webp">
              <img src="/assets/images/director.png" alt="${escapeHtml(dName)}" class="director-img" loading="lazy" width="400" height="400">
            </picture>
            <div class="director-gradient-fade"></div>
          </div>
          <div class="director-quote-content">
            <svg class="quote-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg>
            <blockquote class="director-quote-text">${dQuote}</blockquote>
            <div class="director-quote-author">
              <strong>${dName}</strong>
              <span>${dTitle}</span>
            </div>
            ${button(dCta, localizedPath("/director/", locale), "secondary")}
          </div>
        </div>
      </div>
      <!-- Manager -->
      <div class="review-slide" data-index="1">
        <div class="director-quote-container reversed">
          <div class="director-image-wrapper">
            <picture>
              <source srcset="/assets/images/manager.webp" type="image/webp">
              <img src="/assets/images/manager.png" alt="${escapeHtml(mName)}" class="director-img" loading="lazy" fetchpriority="low" width="400" height="400">
            </picture>
            <div class="director-gradient-fade"></div>
          </div>
          <div class="director-quote-content">
            <svg class="quote-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg>
            <blockquote class="director-quote-text">${mQuote}</blockquote>
            <div class="director-quote-author">
              <strong>${mName}</strong>
              <span>${mTitle}</span>
            </div>
            ${button(mCta, localizedPath("/manager/", locale), "secondary")}
          </div>
        </div>
      </div>
    </div>
    <div class="review-carousel-dots" style="display: flex; justify-content: center; gap: 8px; margin-top: 2rem; position: relative; z-index: 10;">
      <button class="review-dot active" aria-label="Go to slide 1" data-index="0"></button>
      <button class="review-dot" aria-label="Go to slide 2" data-index="1"></button>
    </div>
  </section>`;
}

function directorFullMessage(page, locale) {
  let sections = page.sections?.[locale] || page.sections?.th || page.sections || [];
  if (!Array.isArray(sections)) sections = [];
  return `<section class="director-full-message">
    <div class="director-message-container" data-animate="fade-up">
      ${sections.map((sec, i) => {
        if (sec.highlight) {
          return `<blockquote class="message-highlight" style="animation-delay: ${i * 0.1}s">${escapeHtml(sec.highlight)}</blockquote>`;
        }
        return `<p class="${i === 0 ? 'drop-cap' : ''}" style="animation-delay: ${i * 0.1}s">${escapeHtml(sec.text || "")}</p>`;
      }).join("")}
      ${(() => {
        const signoff = page.signoff?.[locale] || page.signoff?.th || page.signoff;
        if (!signoff) return "";
        return `
      <div class="message-signoff" style="animation-delay: ${sections.length * 0.1}s">
        <img src="${assetPath(signoff.image, "director.png")}" alt="${escapeHtml(signoff.name)}" class="signoff-avatar" loading="lazy" width="64" height="64">
        <div class="signoff-details">
          <strong>${escapeHtml(signoff.name)}</strong>
          <span>${escapeHtml(signoff.title)}</span>
        </div>
      </div>
      `;
      })()}
    </div>
  </section>`;
}

function homeVideoSection(locale) {
  const title = locale === "th" ? "แนะนำโรงเรียน" : locale === "en" ? "School Introduction" : "学校介绍";
  const subtitle = locale === "th" ? "Somkidvittaya School" : locale === "en" ? "Somkidvittaya School" : "somkidvittaya学校";
  const desc = locale === "th" ? "รับชมวิดีโอแนะนำโรงเรียน เพื่อทำความรู้จักกับแนวทางการจัดการเรียนการสอน สภาพแวดล้อม และความตั้งใจของเราในการสร้างพื้นที่แห่งการเรียนรู้สำหรับเด็ก ๆ" : locale === "en" ? "Watch our school introduction video to learn more about our teaching approach, environment, and our dedication to creating a wonderful learning space for children." : "观看我们的学校介绍视频，了解我们的教学方法、环境以及我们致力于为孩子们创造美好学习空间的决心。";

  return `<section class="section video-section" style="padding-top: 2rem; padding-bottom: 4rem;">
  <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 4rem; align-items: center; max-width: 1200px; margin: 0 auto; padding: 0 5vw;">
    <div data-animate="fade-up">
      <p class="eyebrow">${subtitle}</p>
      <h2 style="font-size: 2.5rem; margin-bottom: 1rem;">${title}</h2>
      <p style="color: var(--muted); line-height: 1.7; font-size: 1.1rem;">${desc}</p>
    </div>
    <div style="border-radius: 12px; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.15); position: relative; padding-bottom: 56.25%; height: 0;" data-animate="fade-up" class="video-container">
      <iframe src="https://www.youtube-nocookie.com/embed/HBVkXyl8GVw?si=TE8888H4bXtYiacA" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;" sandbox="allow-scripts allow-same-origin allow-presentation"></iframe>
    </div>
  </div>
</section>`;
}

function parentVoices(locale) {
  const reviews = [
    {
      img: "Baibua.png",
      quote: {
        th: "“ตอนแรกที่เข้าโรงเรียน แม่มีความกังวลมาก ว่าน้องจะปรับตัวได้ไหม ร้องไห้ทุกวันรึเปล่า แต่ปรากฏว่าคุณครูที่นี่ทำให้แม่ประทับใจมาก เพราะมีความใส่ใจเด็ก จำรายละเอียดเล็กๆน้อยๆของเด็กได้ และตัวน้องเองก็มีความสุขในการไปโรงเรียนทุกวัน มีพัฒนาการที่ดีขึ้นเรื่อยๆ ช่วยเหลือตัวเองได้ และมีสังคมที่ดี ประทับใจคุณครูและโรงเรียนมากๆค่ะ”",
        en: "\"At first, I was very worried if my child would adapt or cry every day. However, the teachers here impressed me immensely with their attentiveness. They remember every little detail about the kids. My child is happy going to school every day, shows continuous development, has become more self-reliant, and enjoys a good social environment. I am deeply impressed with the teachers and the school.\"",
        zh: "“刚入学时，我非常担心孩子能否适应，会不会每天哭闹。但结果这里的老师让我印象深刻，因为他们对孩子非常用心，能记住孩子的每一个小细节。孩子每天都很开心地去上学，各方面都在不断进步，不仅能照顾自己，还拥有了很好的社交环境。我对老师和学校感到非常满意。”"
      },
      name: { th: "คุณแม่น้องใจบุญ", en: "Jaiboon's Mother", zh: "Jaiboon的母亲" },
      grade: { th: "อนุบาล 3", en: "Kindergarten 3", zh: "幼儿园大班" }
    },
    {
      img: "Phoenix.png",
      quote: {
        th: "“มีความเปลี่ยนแปลงไปในทางที่ดีขึ้นในหลายๆด้าน ตั้งแต่ย้ายมาเรียนที่สมคิดวิทยา ลูกมีความสุขในการไปโรงเรียนทุกวัน ลูกกลับบ้านมาเล่าเรื่องโรงเรียนด้วยความสนุกสนาน กล้าคิด กล้าแสดงออก มีความชอบและอยากทำกิจกรรมกับทางโรงเรียนทุกกิจกรรม เป็นการตัดสินใจที่ดีและคุ้มค่าที่สุดในการหาสังคมโรงเรียนที่ดี สำหรับอนาคตของลูกค่ะ”",
        en: "\"We have seen positive changes in many aspects since moving to Somkidvittaya. My child is happy to go to school every day, comes home excitedly sharing stories, and has become more confident in expressing thoughts. They are eager to participate in every school activity. Choosing this school was the best and most worthwhile decision to provide a great social environment for my child's future.\"",
        zh: "“自从转到somkidvittaya学校后，我们在很多方面都看到了积极的变化。孩子每天都很开心地去上学，回家后总是兴奋地分享学校里的趣事，变得更加自信，勇于表达自己的想法，并且渴望参与学校的各项活动。为了孩子未来的良好社交环境，选择这所学校是我们做出的最明智、最有价值的决定。”"
      },
      name: { th: "คุณแม่น้องฟินิกซ์", en: "Phoenix's Mother", zh: "Phoenix的母亲" },
      grade: { th: "อนุบาล 3", en: "Kindergarten 3", zh: "幼儿园大班" }
    },
    {
      img: "Rakaeoy.png",
      quote: {
        th: "“ตั้งแต่ตัดสินใจส่งลูกสาวมาเรียนที่โรงเรียนสมคิดวิทยา รู้สึกได้ถึงการเปลี่ยนแปลงในทางที่ดีขึ้นอย่างชัดเจน ลูกมีความสุขกับการไปโรงเรียนทุกวัน กลับมาเล่าเรื่องราวต่าง ๆ ด้วยความสนุกสนาน และมีความมั่นใจ กล้าคิด กล้าแสดงออกมากขึ้น ลูกเป็นเด็กขยัน ตั้งใจเรียน และมีผลการเรียนที่ดีขึ้นอย่างต่อเนื่อง ที่สำคัญคือคุณครูทุกท่านตั้งใจสอน ดูแล และอบรมนักเรียนด้วยความเอาใจใส่ ทำให้ผู้ปกครองรู้สึกมั่นใจและประทับใจเป็นอย่างมาก การตัดสินใจเลือกโรงเรียนสมคิดวิทยาให้ลูก ถือเป็นการตัดสินใจที่ดีและคุ้มค่าที่สุด เพราะได้เห็นลูกมีความสุข เติบโตอย่างมีคุณภาพ และมีพัฒนาการที่ดีขึ้นในทุก ๆ ด้านค่ะ”",
        en: "\"Since we decided to enroll our daughter at Somkidvittaya School, we've clearly noticed positive changes. She is happy going to school every day, enthusiastically shares stories, and has grown more confident and expressive. She is diligent, attentive in class, and her academic performance keeps improving. Most importantly, all the teachers are dedicated, caring, and nurture the students with great attention, giving parents immense confidence and satisfaction. Choosing Somkidvittaya was the best and most rewarding decision, as we see our child happy, growing with quality, and developing well in every aspect.\"",
        zh: "“自从决定把女儿送到somkidvittaya学校以来，我们清楚地感受到了积极的变化。她每天都很开心地去上学，回家后兴高采烈地分享各种故事，变得更加自信和敢于表达。她现在很勤奋，学习专心，成绩也在不断进步。最重要的是，所有的老师都非常尽责，用心教导和照顾学生，这让家长感到无比安心和满意。选择Somkidvittaya是我们做出的最好、最值得的决定，因为我们看到孩子不仅快乐，而且在各方面都得到了高质量的成长和发展。”"
      },
      name: { th: "คุณแม่น้องรักเอย", en: "Rakaeoy's Mother", zh: "Rakaeoy的母亲" },
      grade: { th: "ประถมศึกษาปีที่ 6", en: "Grade 6", zh: "小学六年级" }
    }
  ];

  const eyebrow = locale === "th" ? "เสียงจากผู้ปกครอง" : locale === "en" ? "Parent Voices" : "家长心声";

  const slidesHtml = reviews.map((r, i) => `
    <div class="review-slide ${i === 0 ? 'active' : ''}" data-index="${i}">
      <div class="director-quote-container ${i % 2 === 0 ? 'reversed' : ''}">
        <div class="director-image-wrapper">
          <picture>
            <source srcset="/assets/images/${r.img.replace('.png', '.webp')}" type="image/webp">
            <img src="/assets/images/${r.img}" alt="${escapeHtml(r.name[locale])}" class="director-img" width="280" height="280" loading="lazy" ${i > 0 ? 'fetchpriority="low"' : ''} style="border-radius: 50%; max-width: 280px; height: 280px; box-shadow: 0 20px 40px rgba(0,0,0,0.1); object-fit: cover;">
          </picture>
        </div>
        <div class="director-quote-content">
          <p class="eyebrow">${eyebrow}</p>
          <svg class="quote-icon" style="color: var(--sv-gold); margin-top: 1rem;" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg>
          <blockquote class="director-quote-text" style="font-size: 1.25rem;">${escapeHtml(r.quote[locale])}</blockquote>
          <div class="director-quote-author">
            <strong>${escapeHtml(r.name[locale])}</strong>
            <span style="font-size: 0.9rem; color: var(--muted);">${escapeHtml(r.grade[locale])}</span>
          </div>
        </div>
      </div>
    </div>
  `).join("");

  return `<section class="director-quote-section review-carousel-section" data-animate="fade-up" style="background: var(--sv-stone); padding: 4rem 0; overflow: hidden; position: relative;">
    <div class="review-carousel-track" style="position: relative; width: 100%; ">
      ${slidesHtml}
    </div>
    <div class="review-carousel-dots" style="display: flex; justify-content: center; gap: 8px; margin-top: 2rem; position: relative; z-index: 10;">
      ${reviews.map((_, i) => `<button class="review-dot ${i === 0 ? 'active' : ''}" aria-label="Go to slide ${i+1}" data-index="${i}"></button>`).join("")}
    </div>
  </section>`;
}

function whySV(locale) {
  const content = {
    th: {
      eyebrow: "จุดเด่นของเรา",
      title: "ทำไมต้องสมคิดวิทยา",
      pillars: [
        { icon: "message-circle", title: "สภาพแวดล้อม 2 ภาษา", body: "พัฒนาทักษะภาษาอังกฤษอย่างเป็นธรรมชาติผ่านการใช้งานจริงในชีวิตประจำวัน สร้างความมั่นใจในการสื่อสาร" },
        { icon: "users", title: "เรียนรู้ผ่านการลงมือทำ (PBL)", body: "ห้องเรียนแบบ Active Learning ที่เน้นให้เด็กคิดวิเคราะห์และแก้ปัญหาผ่านโครงงานที่ประยุกต์ใช้ได้ในโลกจริง" },
        { icon: "pie-chart", title: "ดูแลใส่ใจรายบุคคลด้วยข้อมูล", body: "เราใช้ข้อมูลเพื่อติดตามและสนับสนุนพัฒนาการของนักเรียนแต่ละคนอย่างใกล้ชิดและตรงจุดตามศักยภาพ" },
        { icon: "trending-up", title: "เส้นทางการเรียนรู้ที่ต่อเนื่อง", body: "เตรียมความพร้อมอย่างมั่นคงตั้งแต่ระดับเตรียมอนุบาลจนจบประถมศึกษา สู่ทักษะแห่งอนาคตอย่างไร้รอยต่อ" }
      ]
    },
    en: {
      eyebrow: "Our Highlights",
      title: "Why Choose Somkidvittaya",
      pillars: [
        { icon: "message-circle", title: "Natural Bilingual Environment", body: "Develop English proficiency organically through real-world daily interactions for confident communication." },
        { icon: "users", title: "Project-Based Learning", body: "Active classrooms focused on critical thinking and problem-solving through hands-on, real-world projects." },
        { icon: "pie-chart", title: "Data-Informed Care", body: "We use data to closely monitor and support each student's unique development precisely and effectively." },
        { icon: "trending-up", title: "Seamless Academic Pathways", body: "A secure and connected foundation from Pre-K through Primary, preparing students for future skills." }
      ]
    },
    zh: {
      eyebrow: "我们的特色",
      title: "为什么选择 Somkidvittaya",
      pillars: [
        { icon: "message-circle", title: "自然的双语环境", body: "通过日常生活中的实际运用自然地发展英语技能，实现自信交流。" },
        { icon: "users", title: "项目式学习 (PBL)", body: "活跃的课堂重点是通过能应用于现实世界的动手项目培养批判性思维。" },
        { icon: "pie-chart", title: "基于数据的个性化关怀", body: "我们使用数据密切跟踪并精确支持每位学生独特的发展轨迹。" },
        { icon: "trending-up", title: "无缝衔接的学习路径", body: "从学前班到小学阶段的坚实基础，为学生掌握未来技能做好全面准备。" }
      ]
    }
  };

  const data = content[locale] || content.th;
  
  return `<section class="section why-sv-section" data-animate="fade-up" style="position: relative; overflow: hidden; padding-top: 6rem; padding-bottom: 6rem;">
    <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; max-width: 800px; margin: 0 auto 60px auto; width: 100%;">
      <p style="color: var(--sv-crimson); font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin: 0;">${data.eyebrow}</p>
      <h2 style="font-size: 2.5rem; margin-top: 12px; margin-bottom: 0; color: var(--sv-deep);">${data.title}</h2>
    </div>
    
    <div class="why-sv-grid">
      ${data.pillars.map((pillar, i) => `
        <div class="why-sv-card" style="display: flex; flex-direction: column; align-items: flex-start; animation-delay: ${i * 0.1}s; height: 100%;">
          <div class="icon-wrapper" style="width: 64px; height: 64px; background: rgba(139, 29, 50, 0.05); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: var(--sv-crimson); margin-bottom: 24px; transition: all 0.3s ease;">
            <i data-feather="${pillar.icon}" style="width: 32px; height: 32px; stroke-width: 2;"></i>
          </div>
          <h3 style="font-size: 1.3rem; color: var(--sv-deep); margin: 0 0 16px 0; font-weight: 700; line-height: 1.4;">${pillar.title}</h3>
          <p style="color: var(--muted); line-height: 1.7; margin: 0; font-size: 1.05rem;">${pillar.body}</p>
        </div>
      `).join('')}
    </div>
  </section>`;
}

function homeSections(page, locale) {
  return `${stats(locale)}${quickLinks(locale)}${directorQuote(locale)}${homeVideoSection(locale)}${whySV(locale)}${programCards(locale)}${parentVoices(locale)}${news(locale)}${formSection(locale, "quick-inquiry")}`;
}

function aboutSections(page, locale) {
  const sections = page.sections?.[locale] || page.sections?.th || page.sections || [];
  const epilogue = page.epilogue?.[locale] || page.epilogue?.th || page.epilogue || null;
  
  return `<section class="section about-history">
    ${page.intro ? `
    <div class="section-heading">
      <p class="lead">${escapeHtml(t(page, "intro", locale))}</p>
    </div>` : ""}
    <div class="history-timeline">
      <h2 class="timeline-main-title" style="margin-left: 5rem; margin-bottom: 3rem; color: var(--sv-gold); font-size: 2.2rem; font-weight: 700;">
        ${locale === "th" ? "66 ปี แห่งประวัติศาสตร์สมคิดวิทยา" : locale === "en" ? "66 Years of Somkidvittaya History" : "Somkidvittaya 66年历史"}
      </h2>
      ${sections.map(sec => `
        <div class="history-chapter">
          <div class="chapter-header">
            ${sec.subtitle ? `<p class="chapter-subtitle">${escapeHtml(sec.subtitle)}</p>` : ""}
            <h3>${escapeHtml(sec.title || "")}</h3>
            ${sec.body ? `<p class="chapter-body">${escapeHtml(sec.body)}</p>` : ""}
          </div>
          <div class="chapter-events">
            ${(sec.events || []).map(ev => `
              <div class="event-item" data-animate="fade-up">
                <div class="event-year">${escapeHtml(ev.year || "")}</div>
                <div class="event-content">
                  ${ev.title ? `<h4>${escapeHtml(ev.title)}</h4>` : ""}
                  <p>${ev.text ? escapeHtml(ev.text).replace(/\n/g, "<br>").replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>") : ""}</p>
                </div>
              </div>
            `).join("")}
          </div>
          ${Array.isArray(sec.gallery) && sec.gallery.length > 0 ? `
            <div class="heritage-gallery">
              ${sec.gallery.map(photo => `
                <figure class="heritage-card heritage-card--${escapeHtml(photo.layout || "landscape")}" data-animate="fade-up">
                  <div class="heritage-card-media">
                    <img src="${assetPath(`heritage/${photo.image}`)}" alt="${escapeHtml(photo.caption || "")}" loading="lazy" width="800" height="600">
                  </div>
                  <figcaption class="heritage-card-caption">
                    ${photo.year ? `<span class="heritage-card-year">${escapeHtml(photo.year)}</span>` : ""}
                    <span>${escapeHtml(photo.caption || "")}</span>
                  </figcaption>
                </figure>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `).join("")}
    </div>
    ${epilogue ? `
    <div class="epilogue-section">
      <div class="epilogue-giant-graphic">
        <img src="/assets/images/epilogue-graphic.png" alt="Epilogue Graphic" width="800" height="800">
      </div>
      <div class="epilogue-text" style="position: relative; z-index: 2; text-align: center;">
        <svg class="quote-icon" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" style="margin: 0 auto 24px auto;"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg>
        <h3>${escapeHtml(epilogue.title || "")}</h3>
        <div class="epilogue-body">${escapeHtml(epilogue.body || "").replace(/\n/g, "<br>").replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")}</div>
      </div>
    </div>
    ` : ""}
  </section>`;
}


function facultyDirectory(locale) {
  const personnel = dynamicData.personnel || [];
  const execs = personnel.filter(p => p.category === 'executive');
  const teachers = personnel.filter(p => p.category === 'teacher');
  const staff = personnel.filter(p => p.category === 'staff');

  const tExecs = locale === 'th' ? 'คณะผู้บริหาร' : (locale === 'en' ? 'Executive Board' : '执行委员会');
  const tTeachers = locale === 'th' ? 'คณะครู' : (locale === 'en' ? 'Teachers' : '教师');
  const tStaff = locale === 'th' ? 'บุคลากร' : (locale === 'en' ? 'Staff' : '工作人员');
  const viewProfileLabel = locale === 'th' ? 'ดูข้อมูลเพิ่มเติม' : (locale === 'en' ? 'View Profile' : '查看简介');

  const renderCard = (p) => {
    const name = pickLocale(p, 'name', locale);
    const position = pickLocale(p, 'position', locale);
    const bio = pickLocale(p, 'bio', locale);
    const localRel = `faculty/${p.id}.webp`;
    const image = imageHashMap.has(localRel)
      ? assetPath(localRel)
      : (p.image_url || assetPath('', 'real-4.jpg'));
    
    return `<div class="faculty-card" role="button" tabindex="0" data-faculty-id="${escapeHtml(p.id)}" aria-label="${escapeHtml(name)} — ${escapeHtml(viewProfileLabel)}">
      <div class="faculty-image"><img src="${escapeHtml(image)}" alt="${escapeHtml(name)}" loading="lazy" width="400" height="500" /><div class="faculty-gradient-fade"></div></div>
      <div class="faculty-info">
        <h3>${escapeHtml(name)}</h3>
        <p class="position">${escapeHtml(position)}</p>
        ${bio ? `<p class="bio">${escapeHtml(bio)}</p>` : ''}
        <span class="faculty-card-cta">${escapeHtml(viewProfileLabel)} <span aria-hidden="true">→</span></span>
      </div>
    </div>`;
  };

  const renderSection = (title, list) => {
    if (list.length === 0) return '';
    return `<div class="faculty-section">
      <h2 class="text-center">${title}</h2>
      <div class="faculty-grid">
        ${list.map(renderCard).join('')}
      </div>
    </div>`;
  };

  return `<section class="section faculty-directory">
    <div class="container">
      ${renderSection(tExecs, execs)}
      ${renderSection(tTeachers, teachers)}
      ${renderSection(tStaff, staff)}
    </div>
  </section>`;
}

function getPublicFacultyProfiles(locale) {
  const categoryLabels = {
    executive: locale === 'th' ? 'คณะผู้บริหาร' : (locale === 'en' ? 'Executive Board' : '执行委员会'),
    teacher: locale === 'th' ? 'คณะครู' : (locale === 'en' ? 'Teachers' : '教师'),
    staff: locale === 'th' ? 'บุคลากร' : (locale === 'en' ? 'Staff' : '工作人员')
  };
  return (dynamicData.personnel || []).map((p) => {
    const name = pickLocale(p, 'name', locale);
    const altNameRaw = locale === 'th' ? (p.name_en || '') : (p.name_th || '');
    const altName = altNameRaw.trim() && altNameRaw.trim().toLowerCase() !== name.trim().toLowerCase() ? altNameRaw.trim() : '';
    const position = pickLocale(p, 'position', locale);
    const localRel = `faculty/${p.id}.webp`;
    const image = imageHashMap.has(localRel)
      ? assetPath(localRel)
      : (p.image_url || assetPath('', 'real-4.jpg'));
    const cardBio = pickLocale(p, 'bio', locale);
    const bio = (cardBio || p.card_bio || '').trim();
    const emailRaw = String(p.email || '').trim().toLowerCase();
    const schoolEmail = emailRaw.endsWith('@somkidvittaya.ac.th') ? emailRaw : '';
    return {
      id: String(p.id),
      name,
      name_alt: altName,
      position,
      card_bio: cardBio,
      category: categoryLabels[p.category] || '',
      image,
      bio,
      education: String(p.education_history || '').trim(),
      experience: String(p.experience_history || '').trim(),
      office_room: String(p.office_room || '').trim(),
      email: schoolEmail
    };
  });
}


function documentHub(locale) {
  const docs = dynamicData.documents || [];
  
  if (docs.length === 0) {
    return `<section class="section document-hub"><div class="container text-center"><p>${locale === 'th' ? 'ยังไม่มีเอกสารในขณะนี้' : locale === 'zh' ? '暂无文档。' : 'No documents available.'}</p></div></section>`;
  }

  const renderDoc = (doc) => {
    const title = pickLocale(doc, 'title', locale);
    const date = formatDate(doc.created_at, locale, { year: 'numeric', month: 'short', day: 'numeric' });
    const size = doc.file_size_bytes ? (doc.file_size_bytes / 1024 / 1024).toFixed(2) + ' MB' : '';
    
    return `<a href="${escapeHtml(doc.file_url)}" target="_blank" rel="noopener noreferrer" class="document-card">
      <div class="doc-icon"><i data-feather="file-text"></i></div>
      <div class="doc-info">
        <h3>${escapeHtml(title)}</h3>
        <p class="meta"><span>${escapeHtml(doc.file_type.toUpperCase())}</span> ${size ? `• <span>${size}</span>` : ''} • <span>${date}</span></p>
      </div>
      <div class="doc-action"><i data-feather="download"></i></div>
    </a>`;
  };

  return `<section class="section document-hub">
    <div class="container">
      <div class="document-list">
        ${docs.map(renderDoc).join('')}
      </div>
    </div>
  </section>`;
}


function photoGallery(locale) {
  const albums = dynamicData.albums || [];
  
  if (albums.length === 0) {
    return `<section class="section gallery-hub"><div class="container text-center"><p>${locale === 'th' ? 'ยังไม่มีอัลบั้มในขณะนี้' : locale === 'zh' ? '暂无相册。' : 'No albums available.'}</p></div></section>`;
  }

  const renderAlbum = (album) => {
    const title = pickLocale(album, 'title', locale);
    const date = formatDate(album.event_date || album.created_at, locale, { year: 'numeric', month: 'long', day: 'numeric' });
    const sortedPhotos = sortAlbumPhotos(album.album_photos);
    const cover = album.cover_image_url || sortedPhotos[0]?.image_url || sortedPhotos[0]?.photo_url || '/assets/images/real-4.jpg';
    const count = sortedPhotos.length;
    const countLabel = locale === 'th' ? 'รูปภาพ' : locale === 'zh' ? '张照片' : 'Photos';

    return `<div class="album-card" data-album-id="${escapeHtml(album.id)}" role="button" tabindex="0">
      <div class="album-cover"><img src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" loading="lazy" width="600" height="400" /></div>
      <div class="album-info">
        <h3>${escapeHtml(title)}</h3>
        <p class="meta"><span>${escapeHtml(date)}</span> • ${count} ${countLabel}</p>
      </div>
    </div>`;
  };

  return `<section class="section gallery-hub">
    <div class="container">
      <div class="album-grid">
        ${albums.map(renderAlbum).join('')}
      </div>
    </div>
  </section>`;
}

function newsArticleSection(page, locale) {
  const item = page.newsItem || {};
  const dateStr = formatDate(item.published_at || item.created_at, locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const defaultBadge = locale === 'th' ? 'ข่าวประชาสัมพันธ์' : locale === 'zh' ? '新闻动态' : 'News & Announcement';
  const badge = item.category && item.category !== 'activity' ? item.category : defaultBadge;
  const title = pickLocale(item, 'title', locale);
  const content = pickLocale(item, 'content', locale);
  const coverUrl = item.cover_image_url || '';

  const album = item.album_id
    ? (dynamicData.albums || []).find((a) => String(a.id) === String(item.album_id))
    : null;
  const photos = sortAlbumPhotos(album?.album_photos);

  const videoHtml = item.video_url
    ? /\.(mp4|mov|webm)(\?|$)/i.test(item.video_url)
      ? `<div class="news-article-video"><video controls playsinline preload="metadata" src="${escapeHtml(item.video_url)}"></video></div>`
      : `<p style="margin-bottom: 24px;"><a class="button secondary small" href="${validateUrl(item.video_url)}" target="_blank" rel="noopener noreferrer">${locale === 'th' ? 'รับชมวิดีโอกิจกรรม' : locale === 'zh' ? '观看活动视频' : 'Watch Activity Video'} &nearr;</a></p>`
    : '';

  const galleryHtml = photos.length > 0
    ? `<div class="news-modal-gallery">
        <h4 class="news-modal-gallery-title"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg> ${locale === 'th' ? 'ภาพกิจกรรมในงาน' : locale === 'zh' ? '活动相册' : 'Event Photo Gallery'} (${photos.length})</h4>
        <div class="news-modal-gallery-grid">
          ${photos.map((p) => {
            const url = p.image_url || p.photo_url || '';
            const cap = pickLocale(p, 'caption', locale) || title || 'Album photo';
            return url ? `<a href="${validateUrl(url)}" target="_blank" rel="noopener noreferrer"><img src="${validateUrl(url)}" alt="${escapeHtml(cap)}" loading="lazy"></a>` : '';
          }).join('')}
        </div>
      </div>`
    : '';

  const sl = item.social_links || {};
  const socialButtons = [];
  if (sl.facebook) {
    socialButtons.push(`<a class="button ghost small" href="${validateUrl(sl.facebook)}" target="_blank" rel="noopener noreferrer">Facebook &nearr;</a>`);
  }
  if (sl.instagram) {
    socialButtons.push(`<a class="button ghost small" href="${validateUrl(sl.instagram)}" target="_blank" rel="noopener noreferrer">Instagram &nearr;</a>`);
  }
  const socialHtml = socialButtons.length > 0
    ? `<div class="news-social-links">${socialButtons.join('')}</div>`
    : '';

  return `<article class="news-article-section">
    <a class="news-article-back" href="${localizedPath('/news/', locale)}">&larr; ${locale === 'th' ? 'กลับไปหน้าข่าวสารทั้งหมด' : locale === 'zh' ? '返回所有新闻' : 'Back to all news'}</a>
    <header class="news-article-header">
      <div class="news-modal-meta">
        <span class="news-modal-date">${escapeHtml(dateStr)}</span>
        <span class="news-modal-badge">${escapeHtml(badge)}</span>
      </div>
      <h2 class="news-article-title">${escapeHtml(title)}</h2>
    </header>
    ${coverUrl ? `<div class="news-article-cover"><img src="${validateUrl(coverUrl)}" alt="${escapeHtml(title)}"></div>` : ''}
    ${videoHtml}
    <div class="news-article-body">${escapeHtml(content)}</div>
    ${galleryHtml}
    ${socialHtml}
  </article>`;
}

function bodyContent(page, locale) {
  const l = locales[locale];
  if (page.type === "success") {
    const lineHandle = siteSettings.line ? (siteSettings.line.startsWith('@') ? siteSettings.line : '@' + siteSettings.line) : '';
    return `<section class="section">
      <div class="section-heading">
        <p class="eyebrow">${locale === "th" ? "ส่งข้อมูลสำเร็จ" : locale === "zh" ? "提交成功" : "Submission Received"}</p>
        <h2>${locale === "th" ? "ขั้นตอนถัดไป" : locale === "zh" ? "接下来的步骤" : "Next Steps"}</h2>
      </div>
      <div class="hero-actions" style="justify-content: center;">
        ${button(locale === "th" ? "กลับสู่หน้าแรก" : locale === "zh" ? "返回首页" : "Back to Home", localizedPath("/", locale), "primary")}
        ${button(locale === "th" ? "โทรติดต่อโรงเรียน" : locale === "zh" ? "致电学校" : "Call School", `tel:${siteSettings.phone.replace(/[^0-9+]/g, '')}`, "secondary")}
        ${lineHandle ? `<a class="button ghost" href="https://line.me/R/ti/p/${escapeHtml(lineHandle)}" target="_blank" rel="noopener noreferrer">LINE ${escapeHtml(lineHandle)} &nearr;</a>` : ""}
      </div>
    </section>`;
  }
  if (page.type === "news-article") return newsArticleSection(page, locale);
  if (page.type === "director") return directorFullMessage(page, locale);
  if (page.type === "home") return homeSections(page, locale);
  if (page.type === "about") return aboutSections(page, locale);
  if (page.type === "programs") return `${programCards(locale)}${textSections({ ...page, sections: { [locale]: [[locale === "th" ? "ภาพรวมหลักสูตร" : locale === "zh" ? "课程概览" : "Overview", t(page, "summary", locale)]] } }, locale)}`;
  if (page.type === "admissions") return admissions(locale);
  if (page.type === "steps") return admissions(locale);
  if (page.type === "fees") return fees(locale);
  if (page.type === "form") return formSection(locale, "admissions-apply");
  if (page.type === "faq") return faq(locale);
  if (page.type === "life") return life(page, locale);
  if (page.type === "parents") return parents(page, locale);
  if (page.type === "news") return newsArchive(locale);
  if (page.type === "contact") return contact(locale);
  if (page.type === "visit") return schoolVisitSection(locale);
  if (page.type === "faculty") return facultyDirectory(locale);
  if (page.type === "documents") return documentHub(locale);
  if (page.type === "gallery") return photoGallery(locale);
  return textSections(page, locale);
}

function structuredData(page, locale) {
  const l = locales[locale];
  const org = {
    "@context": "https://schema.org",
    "@type": "School",
    name: "Somkidvittaya School",
    alternateName: ["โรงเรียนสมคิดวิทยา", "somkidvittaya学校"],
    foundingDate: "1960-05-17",
    url: pageUrl("/", locale),
    logo: `${siteUrl}/assets/images/logo.png`,
    image: `${siteUrl}/assets/images/real-1.jpg`,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Rayong",
      addressCountry: "TH",
      streetAddress: l.address || siteSettings.address
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 12.6814,
      longitude: 101.2816
    },
    areaServed: "Rayong, Thailand",
    telephone: siteSettings.phone,
    email: siteSettings.email,
    sameAs: [siteSettings.facebook, siteSettings.instagram, siteSettings.youtube].filter(Boolean)
  };
  
  const scripts = [`<script type="application/ld+json">${safeJsonForScript(org)}</script>`];

  if (page.type === "faq" && Array.isArray(globals.faq?.[locale])) {
    const faqLd = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: globals.faq[locale].map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: {
          "@type": "Answer",
          text: a
        }
      }))
    };
    scripts.push(`<script type="application/ld+json">${safeJsonForScript(faqLd)}</script>`);
  }

  if ((page.type === "admissions" || page.type === "steps") && Array.isArray(globals.admissionsSteps?.[locale])) {
    const howToLd = {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: t(page, "title", locale),
      description: t(page, "summary", locale),
      step: globals.admissionsSteps[locale].map((stepTitle, idx) => ({
        "@type": "HowToStep",
        position: idx + 1,
        name: stepTitle,
        url: pageUrl("/admissions/apply/", locale)
      }))
    };
    scripts.push(`<script type="application/ld+json">${safeJsonForScript(howToLd)}</script>`);
  }

  if (page.type === "news-article" && page.newsItem) {
    const item = page.newsItem;
    const articleTitle = pickLocale(item, "title", locale);
    const articleDesc = (pickLocale(item, "excerpt", locale) || pickLocale(item, "content", locale)).slice(0, 220);
    const articleImg = item.og_image_url || item.cover_image_url || `${siteUrl}/assets/images/real-1.jpg`;
    const newsArticleLd = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: articleTitle,
      description: articleDesc,
      image: [articleImg],
      datePublished: item.published_at || item.created_at || new Date().toISOString(),
      dateModified: item.updated_at || item.published_at || item.created_at || new Date().toISOString(),
      mainEntityOfPage: pageUrl(page.path, locale),
      publisher: {
        "@type": "School",
        name: "Somkidvittaya School",
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/assets/images/logo.png`
        }
      }
    };
    scripts.push(`<script type="application/ld+json">${safeJsonForScript(newsArticleLd)}</script>`);

    const homePage = pages.find(p => p.id === "home") || pages[0];
    const newsPage = pages.find(p => p.type === "news");
    const breadcrumb = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t(homePage, "title", locale),
          item: pageUrl("/", locale)
        },
        {
          "@type": "ListItem",
          position: 2,
          name: newsPage ? t(newsPage, "title", locale) : (locale === "th" ? "ข่าวสาร" : locale === "zh" ? "新闻动态" : "News"),
          item: pageUrl("/news/", locale)
        },
        {
          "@type": "ListItem",
          position: 3,
          name: articleTitle,
          item: pageUrl(page.path, locale)
        }
      ]
    };
    scripts.push(`<script type="application/ld+json">${safeJsonForScript(breadcrumb)}</script>`);
    return scripts.join("\n  ");
  }
  
  if (page.id !== "home") {
    const homePage = pages.find(p => p.id === "home") || pages[0];
    const breadcrumb = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t(homePage, "title", locale),
          item: pageUrl("/", locale)
        },
        {
          "@type": "ListItem",
          position: 2,
          name: t(page, "title", locale),
          item: pageUrl(page.path, locale)
        }
      ]
    };
    scripts.push(`<script type="application/ld+json">${safeJsonForScript(breadcrumb)}</script>`);
  }
  
  return scripts.join("\n  ");
}

function html(page, locale, cssHash, jsHash, faviconHash) {
  let fallbackSuffix = " | Somkidvittaya School";
  if (locale === "th") fallbackSuffix = " | โรงเรียนสมคิดวิทยา";
  else if (locale === "zh") fallbackSuffix = " | somkidvittaya学校";
  const fallbackTitle = `${t(page, "title", locale)}${fallbackSuffix}`;
  const fallbackDescription = `${t(page, "summary", locale)} ${seoFallback[locale][1]}`;
  let title, description;
  try {
    let rawSeo = page.seo?.[locale];
    if (rawSeo && !Array.isArray(rawSeo) && rawSeo[locale]) {
      rawSeo = rawSeo[locale];
    }
    const seoArray = rawSeo || [fallbackTitle, fallbackDescription.slice(0, 230)];
    title = seoArray[0];
    description = seoArray[1];
  } catch (e) {
    console.error("SEO Error:", page.id, locale, page.seo?.[locale]);
    title = fallbackTitle;
    description = fallbackDescription.slice(0, 230);
  }

  const ogType = page.type === "news-article" ? "article" : "website";
  const resolvedPageImage = pageImage(page, locale);
  const ogImage = page.ogImageUrl || absoluteAssetUrl(resolvedPageImage, "real-1.jpg");
  
  const alternates = Object.keys(locales).map((code) => `<link rel="alternate" hreflang="${code}" href="${pageUrl(page.path, code)}">`).join("\n  ");
  const xDefault = `<link rel="alternate" hreflang="x-default" href="${pageUrl(page.path, "th")}">`;
  
  return `<!doctype html>
<html lang="${locale}"${locale === "zh" ? " class=\"lang-zh\"" : ""}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="view-transition" content="same-origin">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${page.type === 'success' ? '<meta name="robots" content="noindex, nofollow">' : ''}
  <link rel="canonical" href="${pageUrl(page.path, locale)}">
  ${alternates}
  ${xDefault}
  ${Object.keys(locales).filter(l => l !== locale).map(l => `<meta property="og:locale:alternate" content="${l === "th" ? "th_TH" : l === "en" ? "en_US" : "zh_CN"}">`).join("\n  ")}
  
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:url" content="${pageUrl(page.path, locale)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:locale" content="${locale === "th" ? "th_TH" : locale === "en" ? "en_US" : "zh_CN"}">
  
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
  
  <link rel="preload" as="image" href="${assetPath(resolvedPageImage, "real-1.jpg")}">
  <link rel="preload" as="font" type="font/ttf" href="/assets/fonts/SukhumvitSet-Text.ttf" crossorigin>
  <link rel="preload" as="font" type="font/ttf" href="/assets/fonts/SukhumvitSet-SemiBold.ttf" crossorigin>
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32-${faviconHash}.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16-${faviconHash}.png">
  <link rel="icon" type="image/x-icon" href="/favicon-${faviconHash}.ico">
  <link rel="shortcut icon" href="/favicon-${faviconHash}.ico">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon-${faviconHash}.png">
  <link rel="apple-touch-icon-precomposed" href="/apple-touch-icon-${faviconHash}.png">
  <link rel="manifest" href="/site.webmanifest?v=${faviconHash}">
  <meta name="theme-color" content="#091b30">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css?v=${cssHash}">
  ${structuredData(page, locale)}
</head>
<body class="${page.path === '/' ? 'is-home' : ''}">
  ${header(page, locale)}
  <main id="main">
    ${hero(page, locale)}
    ${bodyContent(page, locale)}
    ${page.type !== 'success' ? `<section class="closing-cta">
      <p class="eyebrow">Somkidvittaya School</p>
      <h2>${locale === "th" ? "พร้อมเริ่มต้นเส้นทางใหม่กับ SV?" : locale === "en" ? "Ready to Begin with SV?" : "准备加入 SV 吗？"}</h2>
      <div class="hero-actions">${button(locales[locale].ctaTour, localizedPath("/contact/", locale), "secondary")}${button(locales[locale].ctaApply, localizedPath("/admissions/apply/", locale), "primary")}</div>
    </section>` : ""}
  </main>
  ${footer(locale)}
  <div id="cookie-banner" class="cookie-banner">
    <div class="cookie-banner-content">
      <p>${locale === 'th' ? 'เว็บไซต์นี้ใช้คุกกี้เพื่อปรับปรุงประสบการณ์การใช้งาน' : 'We use cookies to improve your experience.'}</p>
      <button id="accept-cookies" class="button primary small">${locale === 'th' ? 'ยอมรับ' : 'Accept'}</button>
    </div>
  </div>
    <!-- News Reader Modal -->
  <div id="news-modal" class="news-modal-overlay" aria-hidden="true" role="dialog" aria-modal="true">
    <div class="news-modal-backdrop" data-close-modal></div>
    <div class="news-modal-dialog">
      <button class="news-modal-close" data-close-modal aria-label="Close modal">&times;</button>
      <div class="news-modal-media" id="modal-news-media"></div>
      <div class="news-modal-content">
        <div class="news-modal-meta">
          <span class="news-modal-date" id="modal-news-date"></span>
          <span class="news-modal-badge" id="modal-news-badge"></span>
        </div>
        <h2 class="news-modal-title" id="modal-news-title"></h2>
        <div class="news-modal-body" id="modal-news-body"></div>
        <div class="news-modal-gallery" id="modal-news-gallery"></div>
        <div class="news-modal-footer">
          <div class="news-modal-footer-actions" id="modal-news-actions"></div>
          <button type="button" class="button secondary small" data-close-modal>${locale === 'th' ? 'ปิดหน้าต่าง' : locale === 'zh' ? '关闭窗口' : 'Close'}</button>
        </div>
      </div>
    </div>
  </div>
  ${(page.id === "home" || page.type === "news" || page.type === "gallery") ? `<script type="application/json" id="sv-news-data">${safeJsonForScript(getMergedNews(locale))}</script>
  <script type="application/json" id="sv-albums-data">${safeJsonForScript(dynamicData.albums || [])}</script>` : ""}
  ${page.type === "faculty" ? `<!-- Faculty Profile Modal -->
  <div id="faculty-modal" class="faculty-modal-overlay" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="modal-faculty-name">
    <div class="faculty-modal-backdrop" data-close-faculty-modal></div>
    <div class="faculty-modal-dialog">
      <button type="button" class="faculty-modal-close" data-close-faculty-modal aria-label="${locale === 'th' ? 'ปิดหน้าต่าง' : locale === 'zh' ? '关闭窗口' : 'Close modal'}">&times;</button>
      <div class="faculty-modal-header">
        <div class="faculty-modal-portrait" id="modal-faculty-portrait"></div>
        <div class="faculty-modal-identity">
          <span class="faculty-modal-badge" id="modal-faculty-category"></span>
          <h2 class="faculty-modal-name" id="modal-faculty-name"></h2>
          <p class="faculty-modal-altname" id="modal-faculty-altname"></p>
          <p class="faculty-modal-position" id="modal-faculty-position"></p>
        </div>
      </div>
      <div class="faculty-modal-body" id="modal-faculty-body"></div>
      <div class="faculty-modal-footer">
        <button type="button" class="button secondary small" data-close-faculty-modal>${locale === 'th' ? 'ปิดหน้าต่าง' : locale === 'zh' ? '关闭窗口' : 'Close'}</button>
      </div>
    </div>
  </div>
  <script type="application/json" id="sv-faculty-data">${safeJsonForScript(getPublicFacultyProfiles(locale))}</script>` : ""}
  <script src="/main.js?v=${jsHash}" defer></script>
  ${page.type === "visit" ? `<script src="/visit.js?v=${jsHash}" defer></script>` : ""}
  <script src="https://unpkg.com/feather-icons@4.29.2/dist/feather.min.js" integrity="sha384-qEqAs1VsN9WH2myXDbiP2wGGIttL9bMRZBKCl54ZnzpDlVqbYANP9vMaoT/wvQcf" crossorigin="anonymous"></script>
</body>
</html>`;
}

function buildNewsArticlePages() {
  const seenSlugs = new Set();
  const articlePages = [];
  for (const item of dynamicData.news || []) {
    const rawSlug = item.slug || String(item.id || '').trim();
    if (!rawSlug) continue;
    const articleSlug = rawSlug.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || String(item.id);
    if (seenSlugs.has(articleSlug)) continue;
    seenSlugs.add(articleSlug);

    const titleTh = pickLocale(item, 'title', 'th');
    const titleEn = pickLocale(item, 'title', 'en');
    const titleZh = pickLocale(item, 'title', 'zh');
    const summaryTh = (pickLocale(item, 'excerpt', 'th') || pickLocale(item, 'content', 'th')).slice(0, 180);
    const summaryEn = (pickLocale(item, 'excerpt', 'en') || pickLocale(item, 'content', 'en')).slice(0, 180);
    const summaryZh = (pickLocale(item, 'excerpt', 'zh') || pickLocale(item, 'content', 'zh')).slice(0, 180);
    const ogImageUrl = item.og_image_url || item.cover_image_url || absoluteAssetUrl('', 'real-1.jpg');

    articlePages.push({
      id: `news-article-${articleSlug}`,
      path: `/news/${articleSlug}/`,
      image: item.cover_image_url || 'real-4.jpg',
      ogImageUrl,
      nav: 'news',
      type: 'news-article',
      newsItem: item,
      eyebrow: {
        th: 'ข่าวสารและกิจกรรม',
        en: 'News & Updates',
        zh: '最新动态',
      },
      title: { th: titleTh, en: titleEn, zh: titleZh },
      summary: { th: summaryTh, en: summaryEn, zh: summaryZh },
      lastmod: item.updated_at || item.published_at || item.created_at ? new Date(item.updated_at || item.published_at || item.created_at) : new Date(),
    });
  }
  return articlePages;
}

const newsArticlePages = buildNewsArticlePages();
const allPages = [...pages, ...newsArticlePages];

function outputPath(path, locale) {
  const clean = localizedPath(path, locale).replace(/^\/|\/$/g, "");
  return clean ? join(dist, clean, "index.html") : join(dist, "index.html");
}

function writePage(page, locale, cssHash, jsHash, faviconHash) {
  const file = outputPath(page.path, locale);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html(page, locale, cssHash, jsHash, faviconHash));
}

function copyAsset(src, destName) {
  const dest = join(dist, destName);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join(root, src), dest);
}

function buildSitemap() {
  const urls = allPages.filter((page) => page.type !== 'success').flatMap((page) => Object.keys(locales).map((locale) => {
    const lastmod = page.lastmod ? page.lastmod.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
    return `<url><loc>${pageUrl(page.path, locale)}</loc><lastmod>${lastmod}</lastmod></url>`;
  })).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`;
}

if (existsSync(dist)) rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
mkdirSync(join(dist, "assets", "images"), { recursive: true });

// Read CSS early to compute content hash
const cssOrder = ['variables.css', 'reset.css', 'typography.css', 'layout.css', 'components.css', 'animations.css'];
let combinedCss = '';
for (const file of cssOrder) {
  const filePath = join(root, "src", "css", file);
  if (existsSync(filePath)) {
    combinedCss += readFileSync(filePath, "utf8") + "\n";
  }
}
const minifiedCss = combinedCss.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([\{\}\:\;\,])\s*/g, '$1').trim();
const cssHash = crypto.createHash('md5').update(minifiedCss).digest('hex').substring(0, 8);

const jsContent = readFileSync(join(root, "src/main.js"), "utf8");
const jsHash = crypto.createHash('md5').update(jsContent).digest('hex').substring(0, 8);

const faviconBuffer = readFileSync(join(root, "src/assets/favicon.ico"));
const faviconHash = crypto.createHash('md5').update(faviconBuffer).digest('hex').substring(0, 8);

const imageFilesToCopy = [];
function collectImages(dir, prefix = "") {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectImages(full, rel);
    } else if (entry.isFile()) {
      const hash = crypto.createHash('md5').update(readFileSync(full)).digest('hex').substring(0, 8);
      imageHashMap.set(rel, hash);
      imageFilesToCopy.push(rel);
    }
  }
}
collectImages(join(root, "src/assets/images"));

const videoFilesToCopy = [];
const videosSrcDir = join(root, "src/assets/videos");
if (existsSync(videosSrcDir)) {
  for (const entry of readdirSync(videosSrcDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || !entry.isFile() || !/\.(mp4|webm)$/i.test(entry.name)) continue;
    const full = join(videosSrcDir, entry.name);
    const hash = crypto.createHash('md5').update(readFileSync(full)).digest('hex').substring(0, 8);
    videoHashMap.set(entry.name, hash);
    videoFilesToCopy.push(entry.name);
  }
}

for (const page of allPages) {
  for (const locale of Object.keys(locales)) writePage(page, locale, cssHash, jsHash, faviconHash);
}
  
writeFileSync(join(dist, "styles.css"), minifiedCss);
copyAsset("src/main.js", "main.js");
copyAsset("src/visit.js", "visit.js");

// Copy Favicons and Web App Manifest
const faviconFiles = [
  'favicon.ico',
  'favicon-32x32.png',
  'favicon-16x16.png',
  'apple-touch-icon.png',
  'apple-touch-icon-precomposed.png',
  'android-chrome-192x192.png',
  'android-chrome-512x512.png',
  'site.webmanifest',
  'favicon-v3-final.ico',
  'apple-touch-icon-v3-final.png'
];
for (const file of faviconFiles) {
  if (existsSync(join(root, "src", "assets", file))) {
    copyAsset(`src/assets/${file}`, file);
  }
}
// Also emit filename-hashed favicon copies so Safari drops stale per-path favicon caches
const hashedFavicons = [
  ['favicon.ico', `favicon-${faviconHash}.ico`],
  ['favicon-32x32.png', `favicon-32x32-${faviconHash}.png`],
  ['favicon-16x16.png', `favicon-16x16-${faviconHash}.png`],
  ['apple-touch-icon.png', `apple-touch-icon-${faviconHash}.png`]
];
for (const [srcFile, destFile] of hashedFavicons) {
  if (existsSync(join(root, "src", "assets", srcFile))) {
    copyAsset(`src/assets/${srcFile}`, destFile);
  }
}

// Copy Fonts
mkdirSync(join(dist, "assets", "fonts"), { recursive: true });
for (const font of ['SukhumvitSet-Light.ttf', 'SukhumvitSet-SemiBold.ttf', 'SukhumvitSet-Text.ttf', 'SukhumvitSet-Thin.ttf']) {
  if (existsSync(join(root, 'src', 'assets', 'fonts', font))) {
    copyFileSync(join(root, 'src', 'assets', 'fonts', font), join(dist, "assets", "fonts", font));
  }
}

for (const relImage of imageFilesToCopy) {
  copyAsset(`src/assets/images/${relImage}`, `assets/images/${relImage}`);
}
for (const vidFile of videoFilesToCopy) {
  copyAsset(`src/assets/videos/${vidFile}`, `assets/videos/${vidFile}`);
}

copyAsset("src/admin/index.html", "admin/index.html");
copyAsset("src/admin/config.yml", "admin/config.yml");

const llmsSummary = `# Somkidvittaya School (โรงเรียนสมคิดวิทยา | somkidvittaya学校)

> Founded May 17, 1960 (66 years of learning) in Mueang Rayong, Rayong, Thailand; operated by Siritham Co., Ltd. Over 10,000 alumni across Pre-Prep School (1.5+ years), Prep School (Kindergarten), and Primary levels with Bilingual and Trilingual tracks.

## Quick Facts
- Brand Names: Somkidvittaya School (EN), โรงเรียนสมคิดวิทยา (TH), somkidvittaya学校 (ZH)
- Licensee: Siritham Co., Ltd. (บริษัท ศิริธรรม จำกัด)
- Location: ${siteSettings.address}
- Phone: ${siteSettings.phone}
- Email: ${siteSettings.email}
- LINE Official: ${siteSettings.line}
- Student Portal: ${portalUrl}
- somkid+ Platform: ${somkidplusUrl}
- Tuition Fees: Available upon request from the Admissions Office (${siteUrl}/admissions/fees/)

## Core Pages (TH / EN / ZH)
- Home: ${siteUrl}/ | ${siteUrl}/en/ | ${siteUrl}/zh/
- About & 66-Year History: ${siteUrl}/about/ | ${siteUrl}/en/about/ | ${siteUrl}/zh/about/
- Faculty Directory: ${siteUrl}/about/faculty/ | ${siteUrl}/en/about/faculty/ | ${siteUrl}/zh/about/faculty/
- Academics Overview: ${siteUrl}/academics/ | ${siteUrl}/en/academics/ | ${siteUrl}/zh/academics/
- Pre-Prep School (1.5+ years): ${siteUrl}/academics/pre-kindergarten/
- Prep School (Early Years / Kindergarten): ${siteUrl}/academics/kindergarten/
- Primary School: ${siteUrl}/academics/primary/
- Admissions & Fees: ${siteUrl}/admissions/ | ${siteUrl}/admissions/fees/ | ${siteUrl}/admissions/faq/
- News & Announcements: ${siteUrl}/news/ | ${siteUrl}/en/news/ | ${siteUrl}/zh/news/
- Privacy Notice (PDPA): ${siteUrl}/privacy/ | ${siteUrl}/en/privacy/ | ${siteUrl}/zh/privacy/
`;
writeFileSync(join(dist, "llms.txt"), llmsSummary);

const llmsFull = `${llmsSummary}
## Academic Levels & Admissions Steps
- Levels: Pre-Prep School (1.5+ years), Prep School (Early Years / Kindergarten), Primary (Grades 1-6)
- Tracks: Bilingual Program (5-7 foreign teacher periods/week), Trilingual Program (upcoming)
- Admissions Steps (EN): ${globals.admissionsSteps.en.join(' -> ')}
- Admissions Steps (TH): ${globals.admissionsSteps.th.join(' -> ')}

## Frequently Asked Questions (EN)
${globals.faq.en.map(([q, a]) => `- Q: ${q}\n  A: ${a}`).join('\n')}

## Frequently Asked Questions (TH)
${globals.faq.th.map(([q, a]) => `- Q: ${q}\n  A: ${a}`).join('\n')}
`;
writeFileSync(join(dist, "llms-full.txt"), llmsFull);

writeFileSync(join(dist, "robots.txt"), [
  "User-agent: *",
  "Allow: /",
  "Disallow: /admin/",
  "Disallow: /success/",
  "Disallow: /en/success/",
  "Disallow: /zh/success/",
  "",
  "User-agent: OAI-SearchBot",
  "Allow: /",
  "",
  "User-agent: PerplexityBot",
  "Allow: /",
  "",
  "User-agent: Claude-SearchBot",
  "Allow: /",
  "",
  "User-agent: Google-Extended",
  "Allow: /",
  "",
  `Sitemap: ${siteUrl}/sitemap.xml`,
  ""
].join("\n"));
writeFileSync(join(dist, "sitemap.xml"), buildSitemap());
writeFileSync(join(dist, "_redirects"), `/th/* /:splat 301\n`);

console.log(`Built ${pages.length * Object.keys(locales).length} pages to dist`);
