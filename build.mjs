import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "content");
const STATIC_DIR = path.join(ROOT, "static");
const DIST_DIR = path.join(ROOT, "dist");

const CATEGORIES = [
  "Sport",
  "Kraj",
  "Świat",
  "Życie gwiazd",
  "Programy TV",
  "Wydarzenia",
  "Relacje na żywo"
];

function slugify(input) {
  const map = {
    ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z",
    Ą: "a", Ć: "c", Ę: "e", Ł: "l", Ń: "n", Ó: "o", Ś: "s", Ź: "z", Ż: "z"
  };
  return String(input || "")
    .replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => map[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "#";
  if (raw.startsWith("/") || raw.startsWith("#")) return raw;
  try {
    const parsed = new URL(raw);
    if (["http:", "https:", "mailto:"].includes(parsed.protocol)) {
      return raw;
    }
  } catch {
    return "#";
  }
  return "#";
}

function parseFrontmatter(raw) {
  const text = raw.replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) {
    return { data: {}, body: text };
  }
  const endIdx = text.indexOf("\n---\n", 4);
  if (endIdx === -1) {
    return { data: {}, body: text };
  }

  const yamlBlock = text.slice(4, endIdx);
  const body = text.slice(endIdx + 5).trim();
  const data = {};

  for (const line of yamlBlock.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx === -1) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    let val = trimmed.slice(colonIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, "\n");
    } else if (val === "true") {
      val = true;
    } else if (val === "false") {
      val = false;
    }
    data[key] = val;
  }

  return { data, body };
}

function renderInline(text) {
  let out = escapeHtml(text);
  out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
    return `<img src="${escapeHtml(safeUrl(src))}" alt="${escapeHtml(alt)}" loading="lazy" />`;
  });
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    const cleanHref = safeUrl(href);
    const external = cleanHref.startsWith("http://") || cleanHref.startsWith("https://");
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${escapeHtml(cleanHref)}"${attrs}>${label}</a>`;
  });
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return out;
}

function renderMarkdown(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      blocks.push("<hr />");
      i += 1;
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push(`<blockquote><p>${renderInline(quoteLines.join(" "))}</p></blockquote>`);
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^[-*]\s+/, ""))}</li>`);
        i += 1;
      }
      blocks.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
        i += 1;
      }
      blocks.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s+|>\s?|[-*]\s+|\d+\.\s+|---+$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(`<p>${renderInline(paraLines.join(" "))}</p>`);
  }

  return blocks.join("\n");
}

function formatDatePl(dateStr) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return String(dateStr || "");
  return new Intl.DateTimeFormat("pl-PL", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(date);
}

function estimateReadingMinutes(text) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function writeOut(relPath, content) {
  const full = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
}

function readSettings() {
  const file = path.join(CONTENT_DIR, "settings.json");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function readArticles() {
  const dir = path.join(CONTENT_DIR, "articles");
  if (!fs.existsSync(dir)) return [];
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));

  const items = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const { data, body } = parseFrontmatter(raw);
    if (data.draft === true) continue;

    const base = file.replace(/\.md$/, "");
    const cleanSlug = slugify(base.replace(/^\d{4}-\d{2}-\d{2}-/, "")) || slugify(base);
    const category = String(data.category || "Wydarzenia");
    items.push({
      slug: cleanSlug,
      url: `/artykuly/${cleanSlug}/`,
      title: String(data.title || cleanSlug),
      date: String(data.date || "2026-11-27T12:00:00+01:00"),
      dateFormatted: formatDatePl(data.date || "2026-11-27T12:00:00+01:00"),
      category,
      categorySlug: slugify(category),
      author: String(data.author || "Redakcja Flash Media"),
      featured: Boolean(data.featured),
      cover: data.cover ? String(data.cover) : "/assets/og-default.svg",
      coverAlt: String(data.coverAlt || data.title || "Ilustracja artykułu"),
      excerpt: String(data.excerpt || ""),
      instagramCaption: String(data.instagramCaption || ""),
      readMinutes: estimateReadingMinutes(body),
      html: renderMarkdown(body)
    });
  }

  items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return items;
}

function readPages() {
  const dir = path.join(CONTENT_DIR, "pages");
  const pages = {};
  if (!fs.existsSync(dir)) return pages;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".md"))) {
    const slug = file.replace(/\.md$/, "");
    const raw = fs.readFileSync(path.join(dir, file), "utf8");
    const { data, body } = parseFrontmatter(raw);
    pages[slug] = {
      slug,
      url: `/${slug}/`,
      title: String(data.title || slug),
      description: String(data.description || ""),
      html: String(data.format || "").toLowerCase() === "html" ? body : renderMarkdown(body)
    };
  }
  return pages;
}

function renderLayout({ settings, title, description, currentPath, ogImage, ogType = "website", bodyHtml }) {
  const fullTitle = title === settings.siteName ? `${settings.siteName} — ${settings.tagline}` : `${title} | ${settings.siteName}`;
  const canonical = `${settings.siteUrl.replace(/\/$/, "")}${currentPath}`;
  const ogImgAbs = ogImage?.startsWith("http")
    ? ogImage
    : `${settings.siteUrl.replace(/\/$/, "")}${ogImage || "/assets/og-default.png"}`;

  const navItems = [
    { label: "Start", href: "/" },
    { label: "Sport", href: "/kategoria/sport/" },
    { label: "Kraj", href: "/kategoria/kraj/" },
    { label: "Świat", href: "/kategoria/swiat/" },
    { label: "Życie gwiazd", href: "/kategoria/zycie-gwiazd/" },
    { label: "Programy TV", href: "/kategoria/programy-tv/" },
    { label: "Pogoda", href: "/pogoda/" },
    { label: "Quizy", href: "/quizy/" },
    { label: "O redakcji", href: "/o-redakcji/" },
    { label: "Akredytacje", href: "/akredytacje/" }
  ];

  const navHtml = navItems
    .map((item) => {
      const current = item.href === currentPath ? ' aria-current="page"' : "";
      return `<li><a href="${item.href}"${current}>${escapeHtml(item.label)}</a></li>`;
    })
    .join("");

  return `<!doctype html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description || settings.editorialLead)}" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(settings.siteName)} RSS" href="/rss.xml" />
  <meta property="og:locale" content="pl_PL" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${escapeHtml(fullTitle)}" />
  <meta property="og:description" content="${escapeHtml(description || settings.editorialLead)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:image" content="${escapeHtml(ogImgAbs)}" />
  <link rel="stylesheet" href="/assets/style.css" />
  ${settings.cloudflareAnalyticsToken ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${escapeHtml(settings.cloudflareAnalyticsToken)}"}'></script>` : ""}
</head>
<body>
  <div class="top-strip">
    <div class="container top-strip-inner">
      <div class="top-strip-left">
        <span class="pulse-dot" aria-hidden="true"></span>
        <span>${escapeHtml(settings.siteName)} • ${escapeHtml(settings.tagline)}</span>
      </div>
      <div class="top-strip-links">
        <a href="/akredytacje/">Dla biur prasowych</a>
        <a href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">IG: ${escapeHtml(settings.instagramHandle)}</a>
        <a href="/admin/">Panel redakcji</a>
      </div>
    </div>
  </div>

  <header class="site-header">
    <div class="container header-main">
      <a class="brand" href="/" aria-label="${escapeHtml(settings.siteName)} — strona główna">
        <img class="brand-logo" src="/assets/logo.svg" alt="${escapeHtml(settings.siteName)}" width="180" height="36" />
        <span class="brand-tagline">Sport &bull; Kraj &bull; Świat &bull; Gwiazdy</span>
      </a>
      <div class="header-actions">
        <a class="btn btn-outline-light" href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">Instagram</a>
        <a class="btn btn-accent" href="/akredytacje/">Akredytacje</a>
        <button class="menu-toggle" type="button" data-menu-toggle aria-expanded="false" aria-label="Otwórz menu">☰</button>
      </div>
    </div>
    <nav class="site-nav" aria-label="Główna nawigacja">
      <div class="container">
        <ul class="nav-list" data-nav-list>${navHtml}</ul>
      </div>
    </nav>
  </header>

  <main class="main-wrap">
    <div class="container">
      ${bodyHtml}
    </div>
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <img src="/assets/logo.svg" alt="${escapeHtml(settings.siteName)}" width="160" height="32" />
          <p>${escapeHtml(settings.editorialLead)}</p>
        </div>
        <div>
          <h2 class="footer-title">Działy</h2>
          <ul class="footer-links">
            <li><a href="/kategoria/sport/">Sport</a></li>
            <li><a href="/kategoria/kraj/">Kraj</a></li>
            <li><a href="/kategoria/swiat/">Świat</a></li>
            <li><a href="/kategoria/zycie-gwiazd/">Życie gwiazd</a></li>
            <li><a href="/kategoria/programy-tv/">Programy TV</a></li>
            <li><a href="/kategoria/relacje-na-zywo/">Relacje na żywo</a></li>
            <li><a href="/pogoda/">Pogoda</a></li>
            <li><a href="/quizy/">Quizy</a></li>
          </ul>
        </div>
        <div>
          <h2 class="footer-title">Redakcja i akredytacje</h2>
          <ul class="footer-links">
            <li><a href="/o-redakcji/">O redakcji</a></li>
            <li><a href="/akredytacje/">Akredytacje i kontakt</a></li>
            <li><a href="/polityka-prywatnosci/">Polityka prywatności</a></li>
            <li><a href="/rss.xml">Kanał RSS</a></li>
          </ul>
        </div>
        <div>
          <h2 class="footer-title">Kontakt i social media</h2>
          <ul class="footer-links">
            <li>E-mail: <a href="mailto:${escapeHtml(settings.email)}">${escapeHtml(settings.email)}</a></li>
            <li>Instagram: <a href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">${escapeHtml(settings.instagramHandle)}</a></li>
            <li>Lokalizacja: ${escapeHtml(settings.city)}</li>
            <li><a href="/admin/">Logowanie administratora</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; ${new Date().getFullYear()} ${escapeHtml(settings.siteName)}. Wszystkie prawa zastrzeżone.</span>
        <span>Portal informacyjny i fotorelacje medialne</span>
      </div>
    </div>
  </footer>

  <script src="/assets/app.js" defer></script>
</body>
</html>`;
}

function renderCard(article) {
  const searchData = `${article.title} ${article.category} ${article.excerpt} ${article.author}`;
  return `<article class="card" data-article-card data-category="${escapeHtml(article.categorySlug)}" data-search="${escapeHtml(searchData)}">
    <a class="card-cover" href="${article.url}">
      <img src="${escapeHtml(safeUrl(article.cover))}" alt="${escapeHtml(article.coverAlt)}" loading="lazy" />
    </a>
    <div class="card-body">
      <div><a class="badge" href="/kategoria/${escapeHtml(article.categorySlug)}/">${escapeHtml(article.category)}</a></div>
      <h3 class="card-title"><a href="${article.url}">${escapeHtml(article.title)}</a></h3>
      <p class="card-excerpt">${escapeHtml(article.excerpt)}</p>
      <div class="meta-row">
        <span>${escapeHtml(article.dateFormatted)}</span>
        <span>&bull;</span>
        <span>${article.readMinutes} min czytania</span>
      </div>
    </div>
  </article>`;
}

function renderHome(settings, articles) {
  const hero = articles.find((a) => a.featured) || articles[0];
  const latestSidebar = articles.filter((a) => a !== hero).slice(0, 4);

  const heroHtml = hero
    ? `<article class="hero-card">
        <a class="hero-media" href="${hero.url}">
          <img src="${escapeHtml(safeUrl(hero.cover))}" alt="${escapeHtml(hero.coverAlt)}" />
        </a>
        <div class="hero-body">
          <a class="badge" href="/kategoria/${escapeHtml(hero.categorySlug)}/">${escapeHtml(hero.category)}</a>
          <h1 class="hero-title"><a href="${hero.url}">${escapeHtml(hero.title)}</a></h1>
          <p class="hero-excerpt">${escapeHtml(hero.excerpt)}</p>
          <div class="meta-row">
            <span>${escapeHtml(hero.author)}</span>
            <span>&bull;</span>
            <span>${escapeHtml(hero.dateFormatted)}</span>
            <span>&bull;</span>
            <span>${hero.readMinutes} min</span>
          </div>
        </div>
      </article>`
    : `<div class="empty-state"><h1>${escapeHtml(settings.siteName)}</h1><p>Dodaj pierwszy artykuł w panelu <a href="/admin/">/admin</a>.</p></div>`;

  const quickItemsHtml = latestSidebar.length
    ? latestSidebar
        .map(
          (a) => `<li class="quick-item">
            <span class="badge">${escapeHtml(a.category)}</span>
            <a class="quick-item-title" href="${a.url}">${escapeHtml(a.title)}</a>
            <div class="meta-row"><span>${escapeHtml(a.dateFormatted)}</span></div>
          </li>`
        )
        .join("")
    : `<li class="quick-item">Więcej wiadomości pojawi się wkrótce po dodaniu wpisów w panelu redakcyjnym.</li>`;

  const filterButtons = [
    `<button class="pill-btn is-active" type="button" data-filter="all">Wszystkie</button>`,
    ...CATEGORIES.map(
      (cat) => `<button class="pill-btn" type="button" data-filter="${escapeHtml(slugify(cat))}">${escapeHtml(cat)}</button>`
    )
  ].join("");

  const gridHtml = articles.map(renderCard).join("");

  const bodyHtml = `
    <section class="hero-grid" aria-label="Wyróżniona publikacja">
      ${heroHtml}
      <aside class="sidebar-stack">
        <div class="panel-card panel-card-ig">
          <h2>Relacje na żywo na Instagramie</h2>
          <p>Zdjęcia z trybun, kulisy koncertów i szybkie flesze prosto z wydarzeń — połączone z artykułami w serwisie.</p>
          <a class="btn btn-accent" href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">Obserwuj ${escapeHtml(settings.instagramHandle)}</a>
        </div>
        <div class="panel-card">
          <h2>Najnowsze w redakcji</h2>
          <ul class="quick-list">${quickItemsHtml}</ul>
        </div>
        <div class="panel-card">
          <h3>Akredytacje medialne</h3>
          <p>${escapeHtml(settings.accreditationNote)}</p>
          <a class="btn btn-outline-dark" href="/akredytacje/">Kontakt dla organizatorów</a>
        </div>
      </aside>
    </section>

    <section aria-label="Wszystkie aktualności">
      <div class="section-head">
        <h2 class="section-title">Aktualności i relacje</h2>
      </div>
      <div class="toolbar">
        <div class="filter-pills" role="group" aria-label="Filtruj według kategorii">
          ${filterButtons}
        </div>
        <label class="sr-only" for="news-search">Szukaj artykułów</label>
        <input id="news-search" class="search-input" type="search" placeholder="Szukaj newsa lub wydarzenia..." data-search />
      </div>
      <div class="news-grid">${gridHtml}</div>
      <div class="empty-state" data-empty-filter hidden>Brak publikacji spełniających wybrane kryteria wyszukiwania.</div>
    </section>
  `;

  return renderLayout({
    settings,
    title: settings.siteName,
    description: settings.editorialLead,
    currentPath: "/",
    ogImage: "/assets/og-default.png",
    bodyHtml
  });
}

function renderArticlePage(settings, article, allArticles) {
  const related = allArticles.filter((a) => a.slug !== article.slug).slice(0, 3);
  const relatedHtml = related.length
    ? related
        .map(
          (a) => `<li class="quick-item">
            <span class="badge">${escapeHtml(a.category)}</span>
            <a class="quick-item-title" href="${a.url}">${escapeHtml(a.title)}</a>
            <div class="meta-row"><span>${escapeHtml(a.dateFormatted)}</span></div>
          </li>`
        )
        .join("")
    : `<li class="quick-item">Brak innych publikacji.</li>`;

  const igBox = `<div class="ig-callout">
    <div>
      <strong>Instagram ${escapeHtml(settings.instagramHandle)}</strong>
      <p>${escapeHtml(article.instagramCaption || "Zobacz dodatkowe relacje, zdjęcia i materiały wideo na naszym profilu na Instagramie.")}</p>
    </div>
    <a class="btn btn-accent" href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">Przejdź na IG</a>
  </div>`;

  const bodyHtml = `
    <div class="page-shell">
      <article class="article-panel">
        <div class="breadcrumbs">
          <a href="/">Start</a>
          <span>/</span>
          <a href="/kategoria/${escapeHtml(article.categorySlug)}/">${escapeHtml(article.category)}</a>
        </div>
        <a class="badge" href="/kategoria/${escapeHtml(article.categorySlug)}/">${escapeHtml(article.category)}</a>
        <h1 class="article-title">${escapeHtml(article.title)}</h1>
        <p class="article-lead">${escapeHtml(article.excerpt)}</p>
        <div class="meta-row" style="margin-bottom:20px;">
          <span>Autor: <strong>${escapeHtml(article.author)}</strong></span>
          <span>&bull;</span>
          <time datetime="${escapeHtml(article.date)}">${escapeHtml(article.dateFormatted)}</time>
          <span>&bull;</span>
          <span>${article.readMinutes} min czytania</span>
        </div>
        <figure class="article-cover">
          <img src="${escapeHtml(safeUrl(article.cover))}" alt="${escapeHtml(article.coverAlt)}" />
          <figcaption>${escapeHtml(article.coverAlt)}</figcaption>
        </figure>
        <div class="prose">${article.html}</div>
        ${igBox}
      </article>

      <aside class="sidebar-stack">
        <div class="panel-card">
          <h2>Polecane w redakcji</h2>
          <ul class="quick-list">${relatedHtml}</ul>
        </div>
        <div class="panel-card">
          <h3>Kontakt i akredytacje</h3>
          <p>${escapeHtml(settings.accreditationNote)}</p>
          <p><strong>${escapeHtml(settings.email)}</strong></p>
          <a class="btn btn-outline-dark" href="/akredytacje/">Szczegóły współpracy</a>
        </div>
      </aside>
    </div>
  `;

  return renderLayout({
    settings,
    title: article.title,
    description: article.excerpt,
    currentPath: article.url,
    ogImage: article.cover,
    ogType: "article",
    bodyHtml
  });
}

function renderCategoryPage(settings, categoryName, articles) {
  const catSlug = slugify(categoryName);
  const filtered = articles.filter((a) => a.categorySlug === catSlug);
  const cardsHtml = filtered.length
    ? `<div class="news-grid">${filtered.map(renderCard).join("")}</div>`
    : `<div class="empty-state"><h2>${escapeHtml(categoryName)}</h2><p>W tym dziale nie ma jeszcze opublikowanych wpisów. Dodasz je w <a href="/admin/">panelu redakcji</a>.</p></div>`;

  const bodyHtml = `
    <div class="breadcrumbs">
      <a href="/">Start</a>
      <span>/</span>
      <span>${escapeHtml(categoryName)}</span>
    </div>
    <div class="section-head">
      <h1 class="section-title">${escapeHtml(categoryName)}</h1>
      <span class="meta-row">${filtered.length} publikacji</span>
    </div>
    ${cardsHtml}
  `;

  return renderLayout({
    settings,
    title: categoryName,
    description: `Najnowsze wiadomości i relacje z działu ${categoryName} w serwisie ${settings.siteName}.`,
    currentPath: `/kategoria/${catSlug}/`,
    bodyHtml
  });
}

function renderStaticPage(settings, page) {
  const accreditationBox = page.slug === "akredytacje"
    ? `<div class="panel-card">
        <h2>Dane do kontaktu i wniosków</h2>
        <p><strong>Redakcja:</strong> ${escapeHtml(settings.siteName)}</p>
        <p><strong>E-mail:</strong> <a href="mailto:${escapeHtml(settings.email)}">${escapeHtml(settings.email)}</a></p>
        <p><strong>Instagram:</strong> <a href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">${escapeHtml(settings.instagramHandle)}</a></p>
        <p><strong>Obszar:</strong> ${escapeHtml(settings.city)}</p>
      </div>`
    : "";

  const bodyHtml = `
    <div class="page-shell">
      <article class="article-panel">
        <div class="breadcrumbs">
          <a href="/">Start</a>
          <span>/</span>
          <span>${escapeHtml(page.title)}</span>
        </div>
        <h1 class="article-title">${escapeHtml(page.title)}</h1>
        ${page.description ? `<p class="article-lead">${escapeHtml(page.description)}</p>` : ""}
        <div class="prose">${page.html}</div>
      </article>
      <aside class="sidebar-stack">
        ${accreditationBox}
        <div class="panel-card panel-card-ig">
          <h2>Profil ${escapeHtml(settings.instagramHandle)}</h2>
          <p>Bieżące relacje z wydarzeń sportowych i koncertów prosto z miejsca akcji.</p>
          <a class="btn btn-accent" href="${escapeHtml(safeUrl(settings.instagramUrl))}" target="_blank" rel="noopener noreferrer">Otwórz Instagram</a>
        </div>
      </aside>
    </div>
  `;

  return renderLayout({
    settings,
    title: page.title,
    description: page.description,
    currentPath: page.url,
    bodyHtml
  });
}

function renderRss(settings, articles) {
  const base = settings.siteUrl.replace(/\/$/, "");
  const items = articles
    .slice(0, 20)
    .map(
      (a) => `<item>
        <title>${escapeHtml(a.title)}</title>
        <link>${escapeHtml(base + a.url)}</link>
        <guid>${escapeHtml(base + a.url)}</guid>
        <pubDate>${new Date(a.date).toUTCString()}</pubDate>
        <category>${escapeHtml(a.category)}</category>
        <description>${escapeHtml(a.excerpt)}</description>
      </item>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(settings.siteName)}</title>
    <link>${escapeHtml(base)}</link>
    <description>${escapeHtml(settings.editorialLead)}</description>
    <language>pl-PL</language>
    ${items}
  </channel>
</rss>`;
}

function renderSitemap(settings, urls) {
  const base = settings.siteUrl.replace(/\/$/, "");
  const entries = urls
    .map((u) => `  <url><loc>${escapeHtml(base + u)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>`;
}

function main() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });
  copyDir(STATIC_DIR, DIST_DIR);

  const settings = readSettings();
  const articles = readArticles();
  const pages = readPages();

  writeOut("index.html", renderHome(settings, articles));

  const sitemapUrls = ["/"];

  for (const article of articles) {
    writeOut(`artykuly/${article.slug}/index.html`, renderArticlePage(settings, article, articles));
    sitemapUrls.push(article.url);
  }

  const allCategories = new Set(CATEGORIES);
  for (const article of articles) {
    allCategories.add(article.category);
  }
  for (const cat of allCategories) {
    const slug = slugify(cat);
    writeOut(`kategoria/${slug}/index.html`, renderCategoryPage(settings, cat, articles));
    sitemapUrls.push(`/kategoria/${slug}/`);
  }

  for (const page of Object.values(pages)) {
    writeOut(`${page.slug}/index.html`, renderStaticPage(settings, page));
    sitemapUrls.push(page.url);
  }

  writeOut("rss.xml", renderRss(settings, articles));
  writeOut("sitemap.xml", renderSitemap(settings, sitemapUrls));
  writeOut(
    "robots.txt",
    `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${settings.siteUrl.replace(/\/$/, "")}/sitemap.xml\n`
  );
  writeOut(
    "404.html",
    renderLayout({
      settings,
      title: "Nie znaleziono strony",
      description: "Szukana strona nie istnieje.",
      currentPath: "/404.html",
      bodyHtml: `<div class="empty-state"><h1>404 — Nie znaleziono strony</h1><p>Strona mogła zostać przeniesiona lub usunięta.</p><p><a class="btn btn-accent" href="/">Wróć na stronę główną</a></p></div>`
    })
  );

  console.log(`Built Flash Media: ${articles.length} articles, ${Object.keys(pages).length} static pages -> dist/`);
}

main();
