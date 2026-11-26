(function () {
  const menuButton = document.querySelector("[data-menu-button]");
  const nav = document.querySelector("[data-site-nav]");
  const header = document.querySelector(".site-header");

  if (menuButton && nav) {
    const openLabel = menuButton.getAttribute("aria-label") || "Open main menu";
    const closeLabel = document.documentElement.lang === "th"
      ? "ปิดเมนูหลัก"
      : document.documentElement.lang === "zh"
        ? "关闭主菜单"
        : "Close main menu";

    const setMenuState = (isOpen) => {
      nav.classList.toggle("is-open", isOpen);
      menuButton.setAttribute("aria-expanded", String(isOpen));
      if (header) header.classList.toggle("menu-open", isOpen);
      document.body.classList.toggle("lock-scroll", isOpen);
      menuButton.setAttribute("aria-label", isOpen ? closeLabel : openLabel);
    };

    menuButton.addEventListener("click", () => {
      setMenuState(!nav.classList.contains("is-open"));
    });

    nav.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (link && !link.classList.contains("has-dropdown")) {
        setMenuState(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenuState(false);
    });

    document.addEventListener("click", (event) => {
      if (!header || !nav.classList.contains("is-open")) return;
      if (!header.contains(event.target)) setMenuState(false);
    });

    window.matchMedia("(min-width: 1161px)").addEventListener("change", (e) => {
      if (e.matches && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        document.body.classList.remove("lock-scroll");
        if(header) header.classList.remove("menu-open");
      }
    });
  }

  document.querySelectorAll("[data-faq-trigger]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = button.closest("[data-faq-item]");
      const panel = item.querySelector("[data-faq-panel]");
      const expanded = button.getAttribute("aria-expanded") === "true";

      button.setAttribute("aria-expanded", String(!expanded));
      
      item.classList.toggle("is-open", !expanded);
    });
  });

  const heroSlider = document.querySelector("[data-slides]");
  if (heroSlider) {
    try {
      const slides = JSON.parse(heroSlider.getAttribute("data-slides"));
      if (slides.length > 1) {
        let currentSlide = 0;
        let slideInterval;
        let isPaused = false;
        
        const updateSlide = () => {
          const bgs = heroBgs;
          bgs.forEach((bg, i) => {
            if (i === currentSlide) {
              bg.classList.add('active');
              if (bg.tagName === 'VIDEO') {
                stopTimer(); // Let the video dictate the duration
                bg.currentTime = 0;
                bg.play().catch(() => {});
                
                // Only attach the event once
                if (!bg.hasAttribute('data-ended-listener')) {
                  bg.setAttribute('data-ended-listener', 'true');
                  bg.addEventListener('ended', () => {
                    if (!isPaused) {
                      nextSlide();
                    }
                  });
                }
              } else {
                // If it's an image, make sure the timer is running
                if (!isPaused) {
                  startTimer();
                }
              }
            } else {
              bg.classList.remove('active');
              if (bg.tagName === 'VIDEO') {
                bg.pause();
              }
            }
          });
          
          const indicator = heroIndicator;
          if(indicator) indicator.textContent = `0${currentSlide + 1} / 0${slides.length}`;
        };

        const nextSlide = () => { currentSlide = (currentSlide + 1) % slides.length; updateSlide(); };
        const prevSlide = () => { currentSlide = (currentSlide - 1 + slides.length) % slides.length; updateSlide(); };

        const startTimer = () => { stopTimer(); slideInterval = setInterval(nextSlide, 6000); };
        const stopTimer = () => { clearInterval(slideInterval); };

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          isPaused = true;
        }

        updateSlide(); // Initialize first slide state
        heroSlider.classList.add("is-animating"); // initial zoom

        document.querySelector(".slider-arrow.next")?.addEventListener("click", () => { nextSlide(); });
        document.querySelector(".slider-arrow.prev")?.addEventListener("click", () => { prevSlide(); });
        const pauseBtn = document.querySelector(".slider-pause");
        if(pauseBtn) {
          pauseBtn.addEventListener("click", () => {
            isPaused = !isPaused;
            pauseBtn.innerHTML = isPaused ? `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>` : `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
            pauseBtn.setAttribute(
              "aria-label",
              isPaused
                ? (document.documentElement.lang === "th" ? "เล่นสไลด์ต่อ" : document.documentElement.lang === "zh" ? "继续轮播" : "Resume slideshow")
                : (document.documentElement.lang === "th" ? "หยุดสไลด์ชั่วคราว" : document.documentElement.lang === "zh" ? "暂停轮播" : "Pause slideshow")
            );
            isPaused ? stopTimer() : startTimer();
          });
        }

        document.addEventListener("visibilitychange", () => {
          if (document.hidden) stopTimer();
          else if (!isPaused) startTimer();
        });

        let touchStartX = 0;
let touchStartY = 0;
        heroSlider.addEventListener('touchstart', (e) => {
          touchStartX = e.changedTouches[0].clientX;
        }, { passive: true });
        heroSlider.addEventListener('touchend', (e) => {
          const diff = touchStartX - e.changedTouches[0].clientX;
          if (Math.abs(diff) > 40) {
            if (diff > 0) nextSlide();
            else prevSlide();
          }
        }, { passive: true });
      }
    } catch (e) {
      console.error("Slideshow error:", e);
    }
  }

  // Sticky Header Scroll
  if (header) {
    window.addEventListener("scroll", () => {
      if (window.scrollY > 50) {
        header.classList.add("scrolled");
      } else {
        header.classList.remove("scrolled");
      }
    }, { passive: true });
  }

  // Reveal Animations
  const animateCounter = (el, target, duration) => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      el.textContent = target.toLocaleString('en-US');
      return;
    }
    const easeOutExpo = t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    let startTime = null;
    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const value = Math.round(easeOutExpo(progress) * target);
      el.textContent = value.toLocaleString('en-US');
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = target.toLocaleString('en-US');
      }
    };
    requestAnimationFrame(step);
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        
        // Counter Animations
        entry.target.querySelectorAll(".counter").forEach(counter => {
          if (!counter.dataset.animated) {
            counter.dataset.animated = "true";
            const target = parseInt(counter.getAttribute("data-target"), 10);
            if (!isNaN(target)) {
              animateCounter(counter, target, 1800);
            }
          }
        });

        // Animate legend values too
        entry.target.querySelectorAll(".legend-value").forEach((el, i) => {
          if (!el.dataset.animated) {
            el.dataset.animated = "true";
            const text = el.textContent;
            const num = parseInt(text, 10);
            if (!isNaN(num)) {
              const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              if (prefersReduced) {
                el.textContent = num + "%";
                return;
              }
              el.textContent = "0%";
              setTimeout(() => {
                const easeOutExpo = t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
                let startTime = null;
                const step = (timestamp) => {
                  if (!startTime) startTime = timestamp;
                  const progress = Math.min((timestamp - startTime) / 1400, 1);
                  el.textContent = Math.round(easeOutExpo(progress) * num) + "%";
                  if (progress < 1) requestAnimationFrame(step);
                  else el.textContent = num + "%";
                };
                requestAnimationFrame(step);
              }, i * 200);
            }
          }
        });
        
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -50px 0px", threshold: 0.1 });

  document.querySelectorAll("[data-animate]").forEach(el => {
    el.classList.add(el.getAttribute("data-animate"));
    observer.observe(el);
  });

  if (window.netlifyIdentity) {
    window.netlifyIdentity.on("init", user => {
      if (!user) {
        window.netlifyIdentity.on("login", () => {
          document.location.href = "/admin/";
        });
      }
    });
  }

  
  // Cookie Banner
  const cookieBanner = document.getElementById("cookie-banner");
  if (cookieBanner) {
    if (!localStorage.getItem("cookieConsent")) {
      setTimeout(() => cookieBanner.classList.add("show"), 1000);
    }
    const acceptBtn = document.getElementById("accept-cookies");
    if (acceptBtn) {
      acceptBtn.addEventListener("click", () => {
        localStorage.setItem("cookieConsent", "true");
        cookieBanner.classList.remove("show");
      });
    }
  }

  // Initialize Feather Icons

  // Mobile & Touch Dropdown Toggle
  const navDropdowns = document.querySelectorAll('.nav-item-dropdown');
  const dropdownToggles = document.querySelectorAll('.has-dropdown');
  dropdownToggles.forEach(toggle => {
    toggle.addEventListener('click', (e) => {
      if (window.innerWidth <= 1160) {
        e.preventDefault();
        toggle.parentElement.classList.toggle('is-expanded');
      } else if (window.matchMedia('(any-pointer: coarse)').matches) {
        // iPad / Touch landscape
        if (!toggle.parentElement.classList.contains('is-expanded')) {
          e.preventDefault(); // prevent navigation on first tap
          // close others
          navDropdowns.forEach(d => d.classList.remove('is-expanded'));
          toggle.parentElement.classList.add('is-expanded');
        }
      }
    });
  });

  // Language Switcher Toggle for Mobile/Touch
  const langSwitch = document.querySelector('.language-switch');
  const langWrapper = document.querySelector('.lang-wrapper');
  if (langSwitch && langWrapper) {
    langSwitch.addEventListener('click', (e) => {
      e.preventDefault();
      if (langWrapper.classList.contains('is-active')) {
        langWrapper.classList.remove('is-active');
        langSwitch.blur();
      } else {
        langWrapper.classList.add('is-active');
      }
    });
  }

  // Close dropdowns on outside click
  document.addEventListener('click', (e) => {
    if (langWrapper && !langWrapper.contains(e.target)) {
      langWrapper.classList.remove('is-active');
    }
    if (window.innerWidth > 1160 && window.matchMedia('(any-pointer: coarse)').matches) {
      if (!e.target.closest('.nav-item-dropdown')) {
        navDropdowns.forEach(d => d.classList.remove('is-expanded'));
      }
    }
  });

  if (window.feather) {

    feather.replace();
  }
})();

// Review Carousel Auto-Play Logic
function initReviewCarousel() {
  const reviewSections = document.querySelectorAll('.review-carousel-section');
  
  reviewSections.forEach(section => {
    const slides = section.querySelectorAll('.review-slide');
    const dots = section.querySelectorAll('.review-dot');
    let currentIndex = 0;
    let timer;

    if (slides.length <= 1) return;

    const track = section.querySelector('.review-carousel-track');
    
    function updateHeight() {
      if (slides[currentIndex]) {
        track.style.height = slides[currentIndex].offsetHeight + 'px';
      }
    }

    function goToSlide(index) {
      slides[currentIndex].classList.remove('active');
      dots[currentIndex].classList.remove('active');
      
      currentIndex = index;
      
      slides[currentIndex].classList.add('active');
      dots[currentIndex].classList.add('active');
      
      track.style.transform = `translateX(-${index * 100}%)`;
      updateHeight();
    }
    
    // Initialize height on load and resize
    window.addEventListener('resize', updateHeight);
    setTimeout(updateHeight, 100); // ensure fonts are loaded


    function nextSlide() {
      const nextIndex = (currentIndex + 1) % slides.length;
      goToSlide(nextIndex);
    }

    function startTimer() {
      timer = setInterval(nextSlide, 7000); // 7 seconds per slide
    }

    function resetTimer() {
      clearInterval(timer);
      startTimer();
    }

    dots.forEach((dot, index) => {
      dot.addEventListener('click', () => {
        goToSlide(index);
        resetTimer();
      });
    });

    startTimer();
  });
}

// =========================================================================
// Real-time Dynamic Hydration & News Article / Album Reader Modal
// =========================================================================

const SV_SUPABASE_URL = "https://ufsqavndpjphowuacxfi.supabase.co";
const SV_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_bi6FJMmLsPv85TEnpRwp6Q_uRH9I4JP";
const SV_SUPABASE_HEADERS = { "apikey": SV_SUPABASE_PUBLISHABLE_KEY };

function svSafeText(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function svSafeUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (/^(https?:\/\/|\/[^/])/i.test(trimmed)) return trimmed;
  return "";
}

function svPickLocale(item, base, lang) {
  if (!item) return "";
  if (lang === "zh") {
    const zhVal = item[`${base}_zh`] || item[`${base}_en`] || item[`${base}_th`] || "";
    return String(zhVal).replace(/Somkidvittaya\s*学校/g, "somkidvittaya学校");
  }
  if (lang === "th") return item[`${base}_th`] || item[`${base}_en`] || "";
  return item[`${base}_en`] || item[`${base}_th`] || "";
}

function svFormatDate(val, lang, opts) {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "";
  const localeCode = lang === "th" ? "th-TH" : lang === "zh" ? "zh-CN" : "en-US";
  return d.toLocaleDateString(localeCode, opts);
}

function svSortPhotos(photos) {
  return [...(photos || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
}

function svIsForMainSite(item) {
  if (!item || !Array.isArray(item.site_targets) || item.site_targets.length === 0) return true;
  return item.site_targets.includes("somkidvittaya");
}

function svIsNewsVisible(item) {
  if (!svIsForMainSite(item)) return false;
  if (item.is_published === false) return false;
  if (item.scheduled_at && new Date(item.scheduled_at) > new Date()) return false;
  return true;
}

function svIsAlbumVisible(item) {
  if (!svIsForMainSite(item)) return false;
  return item.is_published !== false;
}

function hydrateEmbeddedData() {
  if (!Array.isArray(window.__SV_NEWS__)) {
    const newsEl = document.getElementById("sv-news-data");
    if (newsEl && newsEl.textContent) {
      try { window.__SV_NEWS__ = JSON.parse(newsEl.textContent); } catch (e) { window.__SV_NEWS__ = []; }
    } else {
      window.__SV_NEWS__ = [];
    }
  }
  if (!Array.isArray(window.__SV_ALBUMS__)) {
    const albumsEl = document.getElementById("sv-albums-data");
    if (albumsEl && albumsEl.textContent) {
      try { window.__SV_ALBUMS__ = JSON.parse(albumsEl.textContent); } catch (e) { window.__SV_ALBUMS__ = []; }
    } else {
      window.__SV_ALBUMS__ = [];
    }
  }
}

function renderModalGalleryGrid(galleryEl, photos, lang) {
  if (!galleryEl) return;
  const sorted = svSortPhotos(photos);
  if (sorted.length === 0) {
    galleryEl.innerHTML = "";
    return;
  }
  const galTitle = lang === "th" ? "ภาพกิจกรรมในงาน" : lang === "zh" ? "活动相册" : "Event Photo Gallery";
  galleryEl.innerHTML = `
    <h4 class="news-modal-gallery-title"><i class="fas fa-images"></i> ${galTitle} (${sorted.length})</h4>
    <div class="news-modal-gallery-grid">
      ${sorted.map(p => {
        const url = svSafeUrl(p.image_url || p.photo_url);
        if (!url) return "";
        const cap = svSafeText(svPickLocale(p, "caption", lang) || "Album photo");
        return `<a href="${svSafeText(url)}" target="_blank" rel="noopener noreferrer"><img src="${svSafeText(url)}" alt="${cap}" loading="lazy"></a>`;
      }).join("")}
    </div>
  `;
}

function renderSocialAndArticleActions(actionsEl, item, lang) {
  if (!actionsEl) return;
  const links = [];
  const newsPath = lang === "th" ? "/news/" : `/${lang}/news/`;
  if (item && item.slug) {
    const label = lang === "th" ? "เปิดหน้าบทความ" : lang === "zh" ? "打开文章页面" : "Open Article Page";
    links.push(`<a class="button ghost small" href="${svSafeText(newsPath + encodeURIComponent(item.slug) + "/")}">${label} &rarr;</a>`);
  }
  const sl = item && item.social_links ? item.social_links : null;
  if (sl && svSafeUrl(sl.facebook)) {
    links.push(`<a class="button ghost small" href="${svSafeText(svSafeUrl(sl.facebook))}" target="_blank" rel="noopener noreferrer">Facebook &nearr;</a>`);
  }
  if (sl && svSafeUrl(sl.instagram)) {
    links.push(`<a class="button ghost small" href="${svSafeText(svSafeUrl(sl.instagram))}" target="_blank" rel="noopener noreferrer">Instagram &nearr;</a>`);
  }
  actionsEl.innerHTML = links.join("");
}

window.openNewsModal = function(newsIdOrSlug) {
  hydrateEmbeddedData();
  const modal = document.getElementById("news-modal");
  if (!modal) return;

  const newsList = window.__SV_NEWS__ || [];
  const item = newsList.find(n => String(n.id) === String(newsIdOrSlug) || (n.slug && n.slug === newsIdOrSlug)) || newsList[0];
  if (!item) return;

  const htmlLang = document.documentElement.lang || "th";
  const title = svPickLocale(item, "title", htmlLang);
  const content = svPickLocale(item, "content", htmlLang);
  const dateStr = svFormatDate(item.published_at || item.created_at, htmlLang, { year: "numeric", month: "long", day: "numeric" });
  const defaultBadge = htmlLang === "th" ? "ข่าวประชาสัมพันธ์" : htmlLang === "zh" ? "新闻动态" : "News & Announcement";
  const badgeText = item.category && item.category !== "activity" ? item.category : defaultBadge;

  const mediaEl = document.getElementById("modal-news-media");
  const dateEl = document.getElementById("modal-news-date");
  const badgeEl = document.getElementById("modal-news-badge");
  const titleEl = document.getElementById("modal-news-title");
  const bodyEl = document.getElementById("modal-news-body");
  const galleryEl = document.getElementById("modal-news-gallery");
  let actionsEl = document.getElementById("modal-news-actions");
  if (!actionsEl) {
    const footerEl = modal.querySelector(".news-modal-footer");
    if (footerEl) {
      actionsEl = document.createElement("div");
      actionsEl.id = "modal-news-actions";
      actionsEl.className = "news-modal-footer-actions";
      footerEl.insertBefore(actionsEl, footerEl.firstChild);
    }
  }

  if (mediaEl) {
    const safeCover = svSafeUrl(item.cover_image_url);
    if (safeCover) {
      mediaEl.innerHTML = `<img src="${svSafeText(safeCover)}" alt="${svSafeText(title)}">`;
      mediaEl.style.display = "flex";
    } else {
      mediaEl.innerHTML = "";
      mediaEl.style.display = "none";
    }
  }

  if (dateEl) dateEl.textContent = dateStr;
  if (badgeEl) badgeEl.textContent = badgeText;
  if (titleEl) titleEl.textContent = title;

  if (bodyEl) {
    bodyEl.innerHTML = "";
    const safeVideo = svSafeUrl(item.video_url);
    if (safeVideo) {
      if (/\.(mp4|mov|webm)(\?|$)/i.test(safeVideo)) {
        bodyEl.insertAdjacentHTML("beforeend", `<div class="news-modal-video"><video controls playsinline preload="metadata" src="${svSafeText(safeVideo)}"></video></div>`);
      } else {
        const watchText = htmlLang === "th" ? "รับชมวิดีโอกิจกรรม" : htmlLang === "zh" ? "观看活动视频" : "Watch Activity Video";
        bodyEl.insertAdjacentHTML("beforeend", `<p><a class="button secondary small" href="${svSafeText(safeVideo)}" target="_blank" rel="noopener noreferrer">${watchText} &nearr;</a></p>`);
      }
    }
    const textDiv = document.createElement("div");
    textDiv.textContent = content;
    bodyEl.appendChild(textDiv);
  }

  if (galleryEl) {
    galleryEl.innerHTML = "";
    if (item.album_id) {
      const albumsList = window.__SV_ALBUMS__ || [];
      const album = albumsList.find(a => String(a.id) === String(item.album_id));
      const cachedPhotos = album && album.album_photos ? album.album_photos : [];
      if (cachedPhotos.length > 0) {
        renderModalGalleryGrid(galleryEl, cachedPhotos, htmlLang);
      } else {
        fetch(`${SV_SUPABASE_URL}/rest/v1/album_photos?album_id=eq.${encodeURIComponent(item.album_id)}&order=sort_order.asc`, { headers: SV_SUPABASE_HEADERS })
          .then(res => res.ok ? res.json() : [])
          .then(photos => {
            if (Array.isArray(photos) && photos.length > 0) {
              renderModalGalleryGrid(galleryEl, photos, htmlLang);
            }
          })
          .catch(() => {});
      }
    }
  }

  renderSocialAndArticleActions(actionsEl, item, htmlLang);

  modal.classList.add("is-active");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("lock-scroll");

  try {
    history.replaceState(null, "", "#news-" + (item.slug || item.id));
  } catch (e) {}
};

window.openAlbumModal = function(albumId) {
  hydrateEmbeddedData();
  const modal = document.getElementById("news-modal");
  if (!modal) return;

  const albumsList = window.__SV_ALBUMS__ || [];
  const album = albumsList.find(a => String(a.id) === String(albumId));
  if (!album) return;

  const htmlLang = document.documentElement.lang || "th";
  const title = svPickLocale(album, "title", htmlLang);
  const desc = svPickLocale(album, "description", htmlLang);
  const dateStr = svFormatDate(album.event_date || album.created_at, htmlLang, { year: "numeric", month: "long", day: "numeric" });
  const badgeText = htmlLang === "th" ? "อัลบั้มภาพกิจกรรม" : htmlLang === "zh" ? "校园相册" : "Photo Album";

  const mediaEl = document.getElementById("modal-news-media");
  const dateEl = document.getElementById("modal-news-date");
  const badgeEl = document.getElementById("modal-news-badge");
  const titleEl = document.getElementById("modal-news-title");
  const bodyEl = document.getElementById("modal-news-body");
  const galleryEl = document.getElementById("modal-news-gallery");
  const actionsEl = document.getElementById("modal-news-actions");
  if (actionsEl) actionsEl.innerHTML = "";

  if (mediaEl) {
    const cover = svSafeUrl(album.cover_image_url || album.album_photos?.[0]?.image_url);
    if (cover) {
      mediaEl.innerHTML = `<img src="${svSafeText(cover)}" alt="${svSafeText(title)}">`;
      mediaEl.style.display = "flex";
    } else {
      mediaEl.innerHTML = "";
      mediaEl.style.display = "none";
    }
  }

  if (dateEl) dateEl.textContent = dateStr;
  if (badgeEl) badgeEl.textContent = badgeText;
  if (titleEl) titleEl.textContent = title;
  if (bodyEl) bodyEl.textContent = desc;

  if (galleryEl) {
    galleryEl.innerHTML = "";
    const cachedPhotos = album.album_photos || [];
    if (cachedPhotos.length > 0) {
      renderModalGalleryGrid(galleryEl, cachedPhotos, htmlLang);
    } else {
      fetch(`${SV_SUPABASE_URL}/rest/v1/album_photos?album_id=eq.${encodeURIComponent(album.id)}&order=sort_order.asc`, { headers: SV_SUPABASE_HEADERS })
        .then(res => res.ok ? res.json() : [])
        .then(photos => {
          if (Array.isArray(photos) && photos.length > 0) {
            renderModalGalleryGrid(galleryEl, photos, htmlLang);
          }
        })
        .catch(() => {});
    }
  }

  modal.classList.add("is-active");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("lock-scroll");
};

window.closeNewsModal = function() {
  const modal = document.getElementById("news-modal");
  if (!modal) return;
  modal.classList.remove("is-active");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lock-scroll");
  try {
    if (location.hash.startsWith("#news-")) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  } catch (e) {}
};

// Global click and key listener for news reader & modal close (CSP safe)
document.addEventListener("click", function(e) {
  if (e.target.closest("[data-close-modal]") || e.target.classList.contains("news-modal-backdrop")) {
    e.preventDefault();
    closeNewsModal();
    return;
  }

  const albumTarget = e.target.closest("[data-album-id]");
  if (albumTarget) {
    const albumId = albumTarget.getAttribute("data-album-id");
    if (albumId) {
      e.preventDefault();
      openAlbumModal(albumId);
      return;
    }
  }

  const target = e.target.closest("[data-news-id]");
  if (target && !e.target.closest(".news-more-link") && !e.target.closest("[data-close-modal]")) {
    const newsId = target.getAttribute("data-news-slug") || target.getAttribute("data-news-id");
    if (newsId) {
      e.preventDefault();
      openNewsModal(newsId);
    }
  }
});

document.addEventListener("keydown", function(e) {
  if (e.key === "Escape") {
    closeNewsModal();
  }
});

function initLiveWebsiteSync() {
  hydrateEmbeddedData();

  if (location.hash && location.hash.startsWith("#news-") && (window.__SV_NEWS__ || []).length > 0) {
    openNewsModal(decodeURIComponent(location.hash.replace("#news-", "")));
  }

  const newsBoard = document.querySelector(".news-board");
  const newsGrid = document.querySelector(".news-grid");
  const albumGrid = document.querySelector(".album-grid");

  if (!newsBoard && !newsGrid && !albumGrid) return;

  const htmlLang = document.documentElement.lang || "th";
  const isTh = htmlLang === "th";
  const isZh = htmlLang === "zh";
  const readMoreText = isTh ? "อ่านเพิ่มเติม" : isZh ? "阅读更多" : "Read more";
  const newsPath = isTh ? "/news/" : `/${htmlLang}/news/`;

  // 1. Live Hydrate News (Home Board or News Archive Grid)
  if (newsBoard || newsGrid) {
    fetch(`${SV_SUPABASE_URL}/rest/v1/news?select=*&is_published=eq.true&order=published_at.desc&limit=20`, { headers: SV_SUPABASE_HEADERS })
      .then(res => res.ok ? res.json() : null)
      .then(async (newsItems) => {
        if (!Array.isArray(newsItems)) return;
        const visibleDynamic = newsItems.filter(svIsNewsVisible);
        if (visibleDynamic.length === 0) return;

        let allNews = [...visibleDynamic];
        if (Array.isArray(window.__SV_NEWS__)) {
          for (const s of window.__SV_NEWS__) {
            if (allNews.length >= 12) break;
            if (!allNews.some(n => String(n.id) === String(s.id) || n.title_th === s.title_th)) {
              allNews.push(s);
            }
          }
        }
        window.__SV_NEWS__ = allNews;

        if (newsBoard) {
          const featured = allNews[0];
          const listItems = allNews.slice(1, 4);

          const title = svPickLocale(featured, "title", htmlLang);
          const snippet = svPickLocale(featured, "excerpt", htmlLang) || svPickLocale(featured, "content", htmlLang);
          const dateStr = svFormatDate(featured.published_at || featured.created_at, htmlLang, { month: "short", day: "numeric" });
          const coverImg = svSafeUrl(featured.cover_image_url) || "/assets/images/real-4.jpg";

          let collageHtml = "";
          if (featured.album_id) {
            try {
              const aRes = await fetch(`${SV_SUPABASE_URL}/rest/v1/album_photos?album_id=eq.${encodeURIComponent(featured.album_id)}&order=sort_order.asc&limit=3`, { headers: SV_SUPABASE_HEADERS });
              if (aRes.ok) {
                const photos = await aRes.json();
                if (Array.isArray(photos) && photos.length > 0) {
                  const viewAlbumLabel = isTh ? "ดูรูปภาพทั้งหมดในอัลบั้ม →" : isZh ? "查看相册中的所有照片 →" : "View all photos in album →";
                  collageHtml = `<div class="news-collage" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 15px;">
                    ${photos.map(p => {
                      const u = svSafeUrl(p.image_url || p.photo_url);
                      return u ? `<img src="${svSafeText(u)}" alt="Album photo" loading="lazy" width="400" height="300" style="width:100%; height:auto; aspect-ratio:4/3; object-fit:cover; border-radius:8px;">` : "";
                    }).join("")}
                  </div>
                  <div style="margin-top: 10px; font-size: 0.85rem; color: var(--sv-gold);"><i class="fas fa-images"></i> ${viewAlbumLabel}</div>`;
                }
              }
            } catch (e) {}
          }

          let listHtml = listItems.map(item => {
            const itemTitle = svPickLocale(item, "title", htmlLang);
            const dStr = svFormatDate(item.published_at || item.created_at, htmlLang, { month: "short", day: "numeric" });
            return `<div class="news-row" data-news-id="${svSafeText(item.id)}" data-news-slug="${svSafeText(item.slug || "")}" role="button" tabindex="0">
              <div class="news-date">${svSafeText(dStr)}</div>
              <div class="news-title">${svSafeText(itemTitle)}</div>
            </div>`;
          }).join("");

          listHtml += `<a href="${newsPath}" class="news-row news-more-link" style="margin-top: auto; border: none;">
            <div class="news-title" style="color: var(--sv-crimson); font-weight: 700;">${readMoreText} &rarr;</div>
          </a>`;

          newsBoard.innerHTML = `
            <div class="news-featured" data-news-id="${svSafeText(featured.id)}" data-news-slug="${svSafeText(featured.slug || "")}" role="button" tabindex="0" style="position: relative; display: block; height: 380px;">
              <img src="${svSafeText(coverImg)}" alt="${svSafeText(title)}" width="800" height="500" loading="lazy" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; z-index: 1; margin: 0;">
              <div class="news-featured-content" style="position: absolute; bottom: 0; left: 0; width: 100%; z-index: 2; padding: 60px 30px 30px; background: linear-gradient(to top, rgba(9, 27, 48, 0.95) 0%, rgba(9, 27, 48, 0.6) 60%, transparent 100%); display: flex; flex-direction: column; justify-content: flex-end;">
                <span style="font-size: 0.8rem; font-weight: 700; color: var(--sv-gold); letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">${svSafeText(dateStr)}</span>
                <h3 style="margin: 0 0 10px 0; color: #ffffff; font-size: 1.5rem;">${svSafeText(title)}</h3>
                <p style="font-size: 0.95rem; color: rgba(255,255,255,0.8); margin-bottom: 0;">${svSafeText(snippet.substring(0, 100))}${snippet.length > 100 ? "..." : ""}</p>
                ${collageHtml}
              </div>
            </div>
            <div class="news-list">${listHtml}</div>
          `;
        }

        if (newsGrid) {
          newsGrid.innerHTML = allNews.map(item => {
            const title = svPickLocale(item, "title", htmlLang);
            const snippet = svPickLocale(item, "excerpt", htmlLang) || svPickLocale(item, "content", htmlLang);
            const date = svFormatDate(item.published_at || item.created_at, htmlLang, { year: "numeric", month: "short", day: "numeric" });
            const cover = svSafeUrl(item.cover_image_url) || "/assets/images/real-4.jpg";
            const readBtnText = isTh ? "อ่านข่าวฉบับเต็ม" : isZh ? "阅读全文" : "Read full story";

            return `<article class="news-card" data-news-id="${svSafeText(item.id)}" data-news-slug="${svSafeText(item.slug || "")}" role="button" tabindex="0">
              <div class="news-card-img">
                <img src="${svSafeText(cover)}" alt="${svSafeText(title)}" loading="lazy" width="600" height="380">
                <span class="news-card-date">${svSafeText(date)}</span>
              </div>
              <div class="news-card-body">
                <h3>${svSafeText(title)}</h3>
                <p>${svSafeText(snippet.substring(0, 120))}${snippet.length > 120 ? "..." : ""}</p>
                <div class="news-card-action">
                  <span class="news-read-btn">${readBtnText} &rarr;</span>
                </div>
              </div>
            </article>`;
          }).join("");
        }

        if (location.hash && location.hash.startsWith("#news-")) {
          openNewsModal(decodeURIComponent(location.hash.replace("#news-", "")));
        }
      })
      .catch(() => {});
  }

  // 2. Live Hydrate Albums (Gallery)
  if (albumGrid) {
    fetch(`${SV_SUPABASE_URL}/rest/v1/albums?select=*,album_photos(*)&is_published=eq.true&order=event_date.desc&limit=20`, { headers: SV_SUPABASE_HEADERS })
      .then(res => res.ok ? res.json() : null)
      .then(albums => {
        if (!Array.isArray(albums)) return;
        const visibleAlbums = albums
          .filter(svIsAlbumVisible)
          .map(a => ({ ...a, album_photos: svSortPhotos(a.album_photos) }));
        if (visibleAlbums.length === 0) return;

        window.__SV_ALBUMS__ = visibleAlbums;

        albumGrid.innerHTML = visibleAlbums.map(album => {
          const title = svPickLocale(album, "title", htmlLang);
          const dStr = svFormatDate(album.event_date || album.created_at, htmlLang, { year: "numeric", month: "long", day: "numeric" });
          const cover = svSafeUrl(album.cover_image_url || album.album_photos?.[0]?.image_url || album.album_photos?.[0]?.photo_url) || "/assets/images/placeholder.jpg";
          const count = album.album_photos ? album.album_photos.length : 0;
          const countLabel = isTh ? "รูปภาพ" : isZh ? "张照片" : "Photos";
          return `<div class="album-card" data-album-id="${svSafeText(album.id)}" role="button" tabindex="0">
            <div class="album-cover"><img src="${svSafeText(cover)}" alt="${svSafeText(title)}" loading="lazy" width="600" height="400" /></div>
            <div class="album-info">
              <h3>${svSafeText(title)}</h3>
              <p class="meta"><span>${svSafeText(dStr)}</span> • ${count} ${countLabel}</p>
            </div>
          </div>`;
        }).join("");
      })
      .catch(() => {});
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initReviewCarousel();
    initLiveWebsiteSync();
  });
} else {
  initReviewCarousel();
  initLiveWebsiteSync();
}
