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
        if (header) header.classList.remove("menu-open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", openLabel);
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
      const heroBgs = Array.from(heroSlider.querySelectorAll('.hero-bg'));
      const heroIndicator = heroSlider.querySelector('.slider-indicator');
      if (slides.length > 1) {
        let currentSlide = 0;
        let slideInterval;
        let isPaused = false;

        let heroVideo = heroSlider.querySelector("video.hero-bg-video");
        let resizeTimer = null;
        let pendingSwapVideo = null;

        const attachVideoEnded = (videoEl) => {
          if (!videoEl || videoEl.hasAttribute('data-ended-listener')) return;
          videoEl.setAttribute('data-ended-listener', 'true');
          videoEl.addEventListener('ended', () => {
            if (!isPaused && currentSlide === 0) {
              nextSlide();
            }
          });
        };

        const getTargetHeroVideoSrc = (videoEl) => {
          if (!videoEl) return null;
          const w = window.innerWidth;
          const rect = heroSlider.getBoundingClientRect();
          const isPortrait = rect.width > 0 ? rect.height > rect.width : window.innerHeight > w;
          if (w <= 600) return videoEl.getAttribute("data-src-mobile");
          if (isPortrait || w <= 860) return videoEl.getAttribute("data-src-tablet");
          if (w <= 1280) return videoEl.getAttribute("data-src-laptop");
          return videoEl.getAttribute("data-src-desktop");
        };

        const selectHeroVideoSrc = (isResize = false) => {
          if (!heroVideo) return;
          const targetSrc = getTargetHeroVideoSrc(heroVideo);
          if (!targetSrc || heroVideo.getAttribute("data-active-src") === targetSrc) return;

          if (!isResize || !heroVideo.getAttribute("data-active-src")) {
            heroVideo.setAttribute("data-active-src", targetSrc);
            heroVideo.src = targetSrc;
            heroVideo.load();
            if (currentSlide === 0 && !isPaused) {
              heroVideo.play().catch(() => {});
            }
            return;
          }

          // On resize across breakpoints, mount a fresh <video> element so Safari/WebKit
          // creates a clean AVPlayerLayer for the new intrinsic aspect ratio instead of
          // shrinking the video into stale object-fit bounds.
          if (pendingSwapVideo) {
            pendingSwapVideo.pause();
            pendingSwapVideo.remove();
            pendingSwapVideo = null;
          }

          const oldVideo = heroVideo;
          const freshVideo = document.createElement("video");
          freshVideo.className = oldVideo.className;
          freshVideo.muted = true;
          freshVideo.defaultMuted = true;
          freshVideo.playsInline = true;
          freshVideo.preload = "auto";
          freshVideo.style.opacity = "0";
          freshVideo.setAttribute("muted", "");
          freshVideo.setAttribute("playsinline", "");
          freshVideo.setAttribute("aria-hidden", "true");
          if (oldVideo.poster) freshVideo.poster = oldVideo.poster;
          ["desktop", "laptop", "tablet", "mobile"].forEach((k) => {
            const val = oldVideo.getAttribute(`data-src-${k}`);
            if (val) freshVideo.setAttribute(`data-src-${k}`, val);
          });
          freshVideo.setAttribute("data-active-src", targetSrc);
          freshVideo.src = targetSrc;
          attachVideoEnded(freshVideo);

          let swapped = false;
          const finishSwap = () => {
            if (swapped) return;
            swapped = true;
            if (pendingSwapVideo === freshVideo) pendingSwapVideo = null;
            if (currentSlide === 0) {
              freshVideo.classList.add("active");
            } else {
              freshVideo.classList.remove("active");
            }

            const completeRemoval = () => {
              // Reveal freshVideo instantaneously on top of oldVideo (no 0.8s fade-from-0 blink)
              freshVideo.style.setProperty("transition", "none", "important");
              freshVideo.style.opacity = currentSlide === 0 ? "1" : "0";
              heroVideo = freshVideo;
              heroBgs[0] = freshVideo;
              requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                  oldVideo.pause();
                  oldVideo.remove();
                  freshVideo.style.removeProperty("transition");
                  freshVideo.style.opacity = "";
                });
              });
            };

            if (currentSlide === 0 && !isPaused) {
              const p = freshVideo.play();
              if (p && typeof p.then === "function") {
                p.then(completeRemoval).catch(completeRemoval);
              } else {
                completeRemoval();
              }
            } else {
              freshVideo.pause();
              completeRemoval();
            }
          };

          const syncAndSwap = () => {
            if (swapped) return;
            const liveTime = Number.isFinite(oldVideo.currentTime) ? oldVideo.currentTime : 0;
            const maxTime = Number.isFinite(freshVideo.duration) && freshVideo.duration > 0.2
              ? freshVideo.duration - 0.1
              : liveTime;
            const targetTime = Math.max(0, Math.min(liveTime, maxTime));
            if (targetTime > 0.05) {
              freshVideo.addEventListener("seeked", finishSwap, { once: true });
              try {
                freshVideo.currentTime = targetTime;
              } catch {
                finishSwap();
              }
            } else {
              finishSwap();
            }
          };

          pendingSwapVideo = freshVideo;
          oldVideo.insertAdjacentElement("afterend", freshVideo);
          freshVideo.addEventListener("loadeddata", syncAndSwap, { once: true });
          freshVideo.addEventListener("error", finishSwap, { once: true });
          setTimeout(finishSwap, 3000);
          freshVideo.load();
        };

        selectHeroVideoSrc(false);
        window.addEventListener("resize", () => {
          clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => selectHeroVideoSrc(true), 220);
        }, { passive: true });
        
        const updateSlide = () => {
          const bgs = heroBgs;
          bgs.forEach((bg, i) => {
            if (i === currentSlide) {
              bg.classList.add('active');
              if (bg.tagName === 'VIDEO') {
                stopTimer(); // Let the video dictate the duration
                bg.currentTime = 0;
                if (!isPaused) {
                  bg.play().catch(() => {});
                } else {
                  bg.pause();
                }
                attachVideoEnded(bg);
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
            const activeBg = heroBgs[currentSlide];
            if (activeBg && activeBg.tagName === "VIDEO") {
              stopTimer();
              if (isPaused) activeBg.pause();
              else activeBg.play().catch(() => {});
            } else {
              isPaused ? stopTimer() : startTimer();
            }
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

  // Language Switcher Toggle for Desktop & Mobile/Touch
  const langSwitch = document.querySelector('.language-switch');
  const langWrapper = document.querySelector('.lang-wrapper');
  if (langSwitch && langWrapper) {
    langSwitch.setAttribute('aria-expanded', 'false');
    langSwitch.addEventListener('click', (e) => {
      e.preventDefault();
      const willOpen = !langWrapper.classList.contains('is-active');
      langWrapper.classList.toggle('is-active', willOpen);
      langSwitch.setAttribute('aria-expanded', String(willOpen));
      if (!willOpen) langSwitch.blur();
    });
  }

  // Close dropdowns on outside click and Escape
  document.addEventListener('click', (e) => {
    if (langWrapper && !langWrapper.contains(e.target)) {
      langWrapper.classList.remove('is-active');
      if (langSwitch) langSwitch.setAttribute('aria-expanded', 'false');
    }
    if (window.innerWidth > 1160 && window.matchMedia('(any-pointer: coarse)').matches) {
      if (!e.target.closest('.nav-item-dropdown')) {
        navDropdowns.forEach(d => d.classList.remove('is-expanded'));
      }
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && langWrapper && langWrapper.classList.contains('is-active')) {
      langWrapper.classList.remove('is-active');
      if (langSwitch) {
        langSwitch.setAttribute('aria-expanded', 'false');
        langSwitch.blur();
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
      let maxH = 0;
      slides.forEach((s) => {
        if (s.offsetHeight > maxH) maxH = s.offsetHeight;
      });
      if (maxH > 0) {
        track.style.height = maxH + 'px';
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
  const clean = (v) => (typeof v === "string" ? v.trim() : v || "");
  if (lang === "zh") {
    const zhVal = clean(item[`${base}_zh`]) || clean(item[`${base}_en`]) || clean(item[`${base}_th`]) || "";
    return String(zhVal).replace(/Somkidvittaya\s*学校/g, "somkidvittaya学校");
  }
  if (lang === "th") return clean(item[`${base}_th`]) || clean(item[`${base}_en`]) || "";
  return clean(item[`${base}_en`]) || clean(item[`${base}_th`]) || "";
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

let svLastModalOpener = null;

async function svFetchJson(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: SV_SUPABASE_HEADERS, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function svCreateImageSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.style.verticalAlign = "-2px";
  svg.style.marginRight = "4px";
  const rect = document.createElementNS(ns, "rect");
  rect.setAttribute("x", "3");
  rect.setAttribute("y", "3");
  rect.setAttribute("width", "18");
  rect.setAttribute("height", "18");
  rect.setAttribute("rx", "2");
  rect.setAttribute("ry", "2");
  const circle = document.createElementNS(ns, "circle");
  circle.setAttribute("cx", "8.5");
  circle.setAttribute("cy", "8.5");
  circle.setAttribute("r", "1.5");
  const poly = document.createElementNS(ns, "polyline");
  poly.setAttribute("points", "21 15 16 10 5 21");
  svg.append(rect, circle, poly);
  return svg;
}

function svRenderModalMedia(mediaEl, url, altText) {
  if (!mediaEl) return;
  const safeUrl = svSafeUrl(url);
  if (safeUrl) {
    const img = document.createElement("img");
    img.src = safeUrl;
    img.alt = altText || "";
    mediaEl.replaceChildren(img);
    mediaEl.style.display = "flex";
  } else {
    mediaEl.replaceChildren();
    mediaEl.style.display = "none";
  }
}

function renderModalGalleryGrid(galleryEl, photos, lang) {
  if (!galleryEl) return;
  const sorted = svSortPhotos(photos);
  if (sorted.length === 0) {
    galleryEl.replaceChildren();
    return;
  }
  const galTitle = lang === "th" ? "ภาพกิจกรรมในงาน" : lang === "zh" ? "活动相册" : "Event Photo Gallery";
  const heading = document.createElement("h4");
  heading.className = "news-modal-gallery-title";
  heading.append(svCreateImageSvg(), document.createTextNode(` ${galTitle} (${sorted.length})`));

  const grid = document.createElement("div");
  grid.className = "news-modal-gallery-grid";
  for (const p of sorted) {
    const url = svSafeUrl(p.image_url || p.photo_url);
    if (!url) continue;
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const img = document.createElement("img");
    img.src = url;
    img.alt = svPickLocale(p, "caption", lang) || "Album photo";
    img.loading = "lazy";
    link.appendChild(img);
    grid.appendChild(link);
  }
  galleryEl.replaceChildren(heading, grid);
}

function renderSocialAndArticleActions(actionsEl, item, lang) {
  if (!actionsEl) return;
  const nodes = [];
  const newsPath = lang === "th" ? "/news/" : `/${lang}/news/`;
  const articleKey = item && (item.slug || item.id);
  if (articleKey && !String(articleKey).startsWith("static-")) {
    const label = lang === "th" ? "เปิดหน้าบทความ" : lang === "zh" ? "打开文章页面" : "Open Article Page";
    const articleLink = document.createElement("a");
    articleLink.className = "button ghost small";
    articleLink.href = newsPath + encodeURIComponent(articleKey) + "/";
    articleLink.textContent = `${label} \u2192`;
    nodes.push(articleLink);
  }
  const sl = item && item.social_links ? item.social_links : null;
  const fbUrl = sl ? svSafeUrl(sl.facebook) : "";
  if (fbUrl) {
    const fbLink = document.createElement("a");
    fbLink.className = "button ghost small";
    fbLink.href = fbUrl;
    fbLink.target = "_blank";
    fbLink.rel = "noopener noreferrer";
    fbLink.textContent = "Facebook \u2197";
    nodes.push(fbLink);
  }
  const igUrl = sl ? svSafeUrl(sl.instagram) : "";
  if (igUrl) {
    const igLink = document.createElement("a");
    igLink.className = "button ghost small";
    igLink.href = igUrl;
    igLink.target = "_blank";
    igLink.rel = "noopener noreferrer";
    igLink.textContent = "Instagram \u2197";
    nodes.push(igLink);
  }
  actionsEl.replaceChildren(...nodes);
}

window.openNewsModal = function(newsIdOrSlug) {
  hydrateEmbeddedData();
  const modal = document.getElementById("news-modal");
  if (!modal) return;
  if (document.activeElement instanceof HTMLElement && !modal.contains(document.activeElement)) {
    svLastModalOpener = document.activeElement;
  }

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

  svRenderModalMedia(mediaEl, item.cover_image_url, title);

  if (dateEl) dateEl.textContent = dateStr;
  if (badgeEl) badgeEl.textContent = badgeText;
  if (titleEl) titleEl.textContent = title;

  if (bodyEl) {
    const bodyNodes = [];
    const safeVideo = svSafeUrl(item.video_url);
    if (safeVideo) {
      if (/\.(mp4|mov|webm)(\?|$)/i.test(safeVideo)) {
        const videoWrap = document.createElement("div");
        videoWrap.className = "news-modal-video";
        const video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.src = safeVideo;
        videoWrap.appendChild(video);
        bodyNodes.push(videoWrap);
      } else {
        const p = document.createElement("p");
        const watchLink = document.createElement("a");
        watchLink.className = "button secondary small";
        watchLink.href = safeVideo;
        watchLink.target = "_blank";
        watchLink.rel = "noopener noreferrer";
        const watchText = htmlLang === "th" ? "รับชมวิดีโอกิจกรรม" : htmlLang === "zh" ? "观看活动视频" : "Watch Activity Video";
        watchLink.textContent = `${watchText} \u2197`;
        p.appendChild(watchLink);
        bodyNodes.push(p);
      }
    }
    const textDiv = document.createElement("div");
    textDiv.textContent = content;
    bodyNodes.push(textDiv);
    bodyEl.replaceChildren(...bodyNodes);
  }

  if (galleryEl) {
    galleryEl.replaceChildren();
    if (item.album_id) {
      const albumsList = window.__SV_ALBUMS__ || [];
      const album = albumsList.find(a => String(a.id) === String(item.album_id));
      const cachedPhotos = album && album.album_photos ? album.album_photos : [];
      if (cachedPhotos.length > 0) {
        renderModalGalleryGrid(galleryEl, cachedPhotos, htmlLang);
      } else {
        svFetchJson(`${SV_SUPABASE_URL}/rest/v1/album_photos?album_id=eq.${encodeURIComponent(item.album_id)}&order=sort_order.asc`)
          .then(photos => {
            if (Array.isArray(photos) && photos.length > 0) {
              renderModalGalleryGrid(galleryEl, photos, htmlLang);
            }
          });
      }
    }
  }

  renderSocialAndArticleActions(actionsEl, item, htmlLang);

  modal.classList.add("is-active");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("lock-scroll");
  modal.querySelector("[data-close-modal]")?.focus();

  try {
    history.replaceState(null, "", "#news-" + (item.slug || item.id));
  } catch (e) {}
};

window.openAlbumModal = function(albumId) {
  hydrateEmbeddedData();
  const modal = document.getElementById("news-modal");
  if (!modal) return;
  if (document.activeElement instanceof HTMLElement && !modal.contains(document.activeElement)) {
    svLastModalOpener = document.activeElement;
  }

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
  if (actionsEl) {
    const galleryPath = htmlLang === "th" ? "/student-life/gallery/" : `/${htmlLang}/student-life/gallery/`;
    const galleryLabel = htmlLang === "th" ? "ดูอัลบั้มภาพทั้งหมด" : htmlLang === "zh" ? "查看全部相册" : "View All Photo Albums";
    const galleryLink = document.createElement("a");
    galleryLink.className = "button ghost small";
    galleryLink.href = galleryPath;
    galleryLink.textContent = `${galleryLabel} \u2192`;
    actionsEl.replaceChildren(galleryLink);
  }

  svRenderModalMedia(mediaEl, album.cover_image_url || album.album_photos?.[0]?.image_url, title);

  if (dateEl) dateEl.textContent = dateStr;
  if (badgeEl) badgeEl.textContent = badgeText;
  if (titleEl) titleEl.textContent = title;
  if (bodyEl) bodyEl.textContent = desc;

  if (galleryEl) {
    galleryEl.replaceChildren();
    const cachedPhotos = album.album_photos || [];
    if (cachedPhotos.length > 0) {
      renderModalGalleryGrid(galleryEl, cachedPhotos, htmlLang);
    } else {
      svFetchJson(`${SV_SUPABASE_URL}/rest/v1/album_photos?album_id=eq.${encodeURIComponent(album.id)}&order=sort_order.asc`)
        .then(photos => {
          if (Array.isArray(photos) && photos.length > 0) {
            renderModalGalleryGrid(galleryEl, photos, htmlLang);
          }
        });
    }
  }

  modal.classList.add("is-active");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("lock-scroll");
  modal.querySelector("[data-close-modal]")?.focus();
};

window.closeNewsModal = function() {
  const modal = document.getElementById("news-modal");
  if (!modal) return;
  modal.querySelectorAll("video").forEach((v) => {
    v.pause();
    v.currentTime = 0;
  });
  modal.classList.remove("is-active");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("lock-scroll");
  if (svLastModalOpener && typeof svLastModalOpener.focus === "function") {
    svLastModalOpener.focus();
  }
  svLastModalOpener = null;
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
    return;
  }
  if ((e.key === "Enter" || e.key === " ") && !e.target.closest("a, button")) {
    const trigger = e.target.closest("[data-album-id], [data-news-id]");
    if (trigger && trigger.getAttribute("role") === "button") {
      e.preventDefault();
      trigger.click();
    }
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
    svFetchJson(`${SV_SUPABASE_URL}/rest/v1/news?select=*&is_published=eq.true&order=published_at.desc&limit=20`)
      .then(async (newsItems) => {
        if (!Array.isArray(newsItems)) return;
        const visibleDynamic = newsItems.filter(svIsNewsVisible);
        if (visibleDynamic.length === 0) return;

        let allNews = [...visibleDynamic];
        if (Array.isArray(window.__SV_NEWS__)) {
          for (const s of window.__SV_NEWS__) {
            if (allNews.length >= 12) break;
            if (String(s.id).startsWith("static-") && !allNews.some(n => String(n.id) === String(s.id) || n.title_th === s.title_th)) {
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
              const photos = await svFetchJson(`${SV_SUPABASE_URL}/rest/v1/album_photos?album_id=eq.${encodeURIComponent(featured.album_id)}&order=sort_order.asc&limit=3`);
              if (Array.isArray(photos) && photos.length > 0) {
                const viewAlbumLabel = isTh ? "ดูรูปภาพทั้งหมดในอัลบั้ม →" : isZh ? "查看相册中的所有照片 →" : "View all photos in album →";
                collageHtml = `<div class="news-collage" style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 15px;">
                  ${photos.map(p => {
                    const u = svSafeUrl(p.image_url || p.photo_url);
                    return u ? `<img src="${svSafeText(u)}" alt="Album photo" loading="lazy" width="400" height="300" style="width:100%; height:auto; aspect-ratio:4/3; object-fit:cover; border-radius:8px;">` : "";
                  }).join("")}
                </div>
                <div style="margin-top: 10px; font-size: 0.85rem; color: var(--sv-gold);"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg> ${viewAlbumLabel}</div>`;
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
            <div class="news-featured" data-news-id="${svSafeText(featured.id)}" data-news-slug="${svSafeText(featured.slug || "")}" role="button" tabindex="0" style="position: relative; display: block; min-height: 380px;">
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
    svFetchJson(`${SV_SUPABASE_URL}/rest/v1/albums?select=*,album_photos(*)&is_published=eq.true&order=event_date.desc&limit=20`)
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
          const cover = svSafeUrl(album.cover_image_url || album.album_photos?.[0]?.image_url || album.album_photos?.[0]?.photo_url) || "/assets/images/real-4.jpg";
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

function initFacultyModal() {
  const modal = document.getElementById("faculty-modal");
  const dataEl = document.getElementById("sv-faculty-data");
  if (!modal || !dataEl) return;

  let profiles = [];
  try {
    profiles = JSON.parse(dataEl.textContent || "[]");
  } catch {
    return;
  }
  const byId = new Map(profiles.map((p) => [String(p.id), p]));
  const localImageById = new Map(
    profiles
      .filter((p) => typeof p.image === "string" && p.image.startsWith("/assets/images/faculty/"))
      .map((p) => [String(p.id), p.image])
  );
  const htmlLang = (document.documentElement.lang || "th").toLowerCase();
  const categoryLabels = {
    executive: htmlLang === "th" ? "คณะผู้บริหาร" : htmlLang === "zh" ? "执行委员会" : "Executive Board",
    teacher: htmlLang === "th" ? "คณะครู" : htmlLang === "zh" ? "教师" : "Teachers",
    staff: htmlLang === "th" ? "บุคลากร" : htmlLang === "zh" ? "工作人员" : "Staff"
  };
  const viewProfileLabel = htmlLang === "th" ? "ดูข้อมูลเพิ่มเติม" : htmlLang === "zh" ? "查看简介" : "View Profile";
  const labels = {
    about: htmlLang === "th" ? "บทบาทและหน้าที่" : htmlLang === "zh" ? "职责与简介" : "Role & Responsibilities",
    education: htmlLang === "th" ? "ประวัติการศึกษา" : htmlLang === "zh" ? "教育背景" : "Education",
    experience: htmlLang === "th" ? "ประสบการณ์ทำงาน" : htmlLang === "zh" ? "工作经历" : "Experience",
    office: htmlLang === "th" ? "ห้องทำงาน" : htmlLang === "zh" ? "办公室" : "Office",
    email: htmlLang === "th" ? "อีเมลโรงเรียน" : htmlLang === "zh" ? "学校邮箱" : "School Email",
    empty: htmlLang === "th" ? "บุคลากรโรงเรียนสมคิดวิทยา" : htmlLang === "zh" ? "颂吉维塔亚学校教职员工" : "Somkidvittaya School Faculty & Staff"
  };

  let lastTriggerEl = null;
  let activePersonId = null;

  const createSection = (titleText, contentLines, asList = false) => {
    const sec = document.createElement("div");
    sec.className = "faculty-modal-section";
    const h3 = document.createElement("h3");
    h3.textContent = titleText;
    sec.appendChild(h3);
    if (asList && contentLines.length > 1) {
      const ul = document.createElement("ul");
      ul.className = "faculty-modal-list";
      contentLines.forEach((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        ul.appendChild(li);
      });
      sec.appendChild(ul);
    } else {
      const p = document.createElement("p");
      p.textContent = contentLines.join("\n");
      sec.appendChild(p);
    }
    return sec;
  };

  const openModal = (person, triggerEl) => {
    if (!person) return;
    if (triggerEl) lastTriggerEl = triggerEl;
    else if (!modal.classList.contains("is-open")) lastTriggerEl = document.activeElement;
    activePersonId = String(person.id);

    const portraitEl = document.getElementById("modal-faculty-portrait");
    const catEl = document.getElementById("modal-faculty-category");
    const nameEl = document.getElementById("modal-faculty-name");
    const altEl = document.getElementById("modal-faculty-altname");
    const posEl = document.getElementById("modal-faculty-position");
    const bodyEl = document.getElementById("modal-faculty-body");

    if (portraitEl) {
      const img = document.createElement("img");
      img.src = svSafeUrl(person.image) || "/assets/images/real-4.jpg";
      img.alt = person.name || "";
      img.width = 240;
      img.height = 300;
      portraitEl.replaceChildren(img);
    }
    if (catEl) {
      catEl.textContent = person.category || "";
      catEl.style.display = person.category ? "" : "none";
    }
    if (nameEl) nameEl.textContent = person.name || "";
    if (altEl) {
      altEl.textContent = person.name_alt || "";
      altEl.style.display = person.name_alt ? "" : "none";
    }
    if (posEl) posEl.textContent = person.position || "";

    if (bodyEl) {
      const nodes = [];
      if (person.bio) {
        nodes.push(createSection(labels.about, person.bio.split(/\r?\n/).map((s) => s.trim()).filter(Boolean), false));
      }
      if (person.education) {
        const lines = person.education.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (lines.length) nodes.push(createSection(labels.education, lines, true));
      }
      if (person.experience) {
        const lines = person.experience.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (lines.length) nodes.push(createSection(labels.experience, lines, true));
      }

      if (person.office_room || person.email) {
        const metaGrid = document.createElement("div");
        metaGrid.className = "faculty-modal-meta-grid";
        if (person.office_room) {
          const item = document.createElement("div");
          item.className = "faculty-modal-meta-item";
          const lbl = document.createElement("span");
          lbl.className = "faculty-modal-meta-label";
          lbl.textContent = labels.office;
          const val = document.createElement("strong");
          val.textContent = person.office_room;
          item.append(lbl, val);
          metaGrid.appendChild(item);
        }
        if (person.email) {
          const item = document.createElement("div");
          item.className = "faculty-modal-meta-item";
          const lbl = document.createElement("span");
          lbl.className = "faculty-modal-meta-label";
          lbl.textContent = labels.email;
          const link = document.createElement("a");
          link.href = `mailto:${person.email}`;
          link.textContent = person.email;
          item.append(lbl, link);
          metaGrid.appendChild(item);
        }
        nodes.push(metaGrid);
      }

      if (nodes.length === 0) {
        const emptyP = document.createElement("p");
        emptyP.className = "faculty-modal-empty";
        emptyP.textContent = labels.empty;
        nodes.push(emptyP);
      }
      bodyEl.replaceChildren(...nodes);
    }

    modal.setAttribute("aria-hidden", "false");
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";
    const closeBtn = modal.querySelector(".faculty-modal-close");
    if (closeBtn) closeBtn.focus();
  };

  const closeModal = () => {
    if (!modal.classList.contains("is-open")) return;
    activePersonId = null;
    modal.setAttribute("aria-hidden", "true");
    modal.classList.remove("is-open");
    document.body.style.overflow = "";
    if (lastTriggerEl && typeof lastTriggerEl.focus === "function") {
      lastTriggerEl.focus();
    }
  };

  const normalizeLivePerson = (p) => {
    const id = String(p.id);
    const name = svPickLocale(p, "name", htmlLang);
    const altRaw = htmlLang === "th" ? (p.name_en || "") : (p.name_th || "");
    const altName = altRaw.trim() && altRaw.trim().toLowerCase() !== name.trim().toLowerCase() ? altRaw.trim() : "";
    const position = svPickLocale(p, "position", htmlLang);
    const cardBio = svPickLocale(p, "bio", htmlLang);
    const bio = (cardBio || p.card_bio || "").trim();
    const emailRaw = String(p.email || "").trim().toLowerCase();
    const schoolEmail = emailRaw.endsWith("@somkidvittaya.ac.th") ? emailRaw : "";
    const image = localImageById.get(id) || svSafeUrl(p.image_url) || "/assets/images/real-4.jpg";
    return {
      id,
      raw_category: p.category || "staff",
      name,
      name_alt: altName,
      position,
      card_bio: cardBio,
      category: categoryLabels[p.category] || "",
      image,
      bio,
      education: String(p.education_history || "").trim(),
      experience: String(p.experience_history || "").trim(),
      office_room: String(p.office_room || "").trim(),
      email: schoolEmail
    };
  };

  const buildFacultyCardEl = (p) => {
    const card = document.createElement("div");
    card.className = "faculty-card";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("data-faculty-id", p.id);
    card.setAttribute("aria-label", `${p.name} — ${viewProfileLabel}`);

    const imgWrap = document.createElement("div");
    imgWrap.className = "faculty-image";
    const img = document.createElement("img");
    img.src = p.image;
    img.alt = p.name;
    img.loading = "lazy";
    img.width = 400;
    img.height = 500;
    const fade = document.createElement("div");
    fade.className = "faculty-gradient-fade";
    imgWrap.append(img, fade);

    const info = document.createElement("div");
    info.className = "faculty-info";
    const h3 = document.createElement("h3");
    h3.textContent = p.name;
    const pos = document.createElement("p");
    pos.className = "position";
    pos.textContent = p.position;
    info.append(h3, pos);
    if (p.card_bio) {
      const bioP = document.createElement("p");
      bioP.className = "bio";
      bioP.textContent = p.card_bio;
      info.appendChild(bioP);
    }
    const cta = document.createElement("span");
    cta.className = "faculty-card-cta";
    cta.textContent = `${viewProfileLabel} `;
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "→";
    cta.appendChild(arrow);
    info.appendChild(cta);

    card.append(imgWrap, info);
    return card;
  };

  const getGridSignature = (list) =>
    list.map((p) => `${p.id}|${p.name}|${p.position}|${p.card_bio || ""}`).join(";;");

  // Live Hydrate Faculty Directory from Supabase (PDPA-safe public columns only)
  const dirContainer = document.querySelector(".faculty-directory .container");
  const initialSig = getGridSignature(profiles);
  svFetchJson(
    `${SV_SUPABASE_URL}/rest/v1/personnel?select=id,name_th,name_en,position_th,position_en,category,bio_th,bio_en,card_bio,education_history,experience_history,office_room,email,image_url,sort_order&is_active=eq.true&order=sort_order.asc`
  )
    .then((rows) => {
      if (!Array.isArray(rows) || rows.length === 0) return;
      const liveProfiles = rows.map(normalizeLivePerson);
      byId.clear();
      liveProfiles.forEach((p) => byId.set(p.id, p));

      if (dirContainer && getGridSignature(liveProfiles) !== initialSig) {
        const groups = [
          { key: "executive", title: categoryLabels.executive },
          { key: "teacher", title: categoryLabels.teacher },
          { key: "staff", title: categoryLabels.staff }
        ];
        const sections = [];
        groups.forEach((g) => {
          const list = liveProfiles.filter((p) => p.raw_category === g.key);
          if (list.length === 0) return;
          const sec = document.createElement("div");
          sec.className = "faculty-section";
          const h2 = document.createElement("h2");
          h2.className = "text-center";
          h2.textContent = g.title;
          const grid = document.createElement("div");
          grid.className = "faculty-grid";
          list.forEach((p) => grid.appendChild(buildFacultyCardEl(p)));
          sec.append(h2, grid);
          sections.push(sec);
        });
        if (sections.length > 0) dirContainer.replaceChildren(...sections);
      }

      if (activePersonId && modal.classList.contains("is-open")) {
        const updated = byId.get(activePersonId);
        if (updated) openModal(updated, lastTriggerEl);
      }
    })
    .catch(() => {});

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-faculty-modal]")) {
      closeModal();
      return;
    }
    const card = e.target.closest(".faculty-card[data-faculty-id]");
    if (card) {
      const id = card.getAttribute("data-faculty-id");
      openModal(byId.get(String(id)), card);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("is-open")) {
      closeModal();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      const card = document.activeElement?.closest?.(".faculty-card[data-faculty-id]");
      if (card) {
        e.preventDefault();
        const id = card.getAttribute("data-faculty-id");
        openModal(byId.get(String(id)), card);
      }
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    initReviewCarousel();
    initLiveWebsiteSync();
    initFacultyModal();
  });
} else {
  initReviewCarousel();
  initLiveWebsiteSync();
  initFacultyModal();
}
