/* Motion for the portfolio: custom cursor, hero parallax, card tilt,
   magnetic buttons, scroll reveals and a reading progress bar.
   Everything here is extra: the pages read fully without it, and it all
   stays off for people who ask their device to reduce motion. */
{
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Reading progress ---------- */
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  const setProgress = () => {
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  setProgress();
  addEventListener("scroll", setProgress, { passive: true });
  addEventListener("resize", setProgress);

  if (!calm) {
    /* ---------- Scroll reveals ----------
       Only things below the fold at load are hidden, so the first screen
       is always complete, and printing shows everything. */
    // A wide section holding a long gallery reveals piece by piece instead.
    const targets = [...document.querySelectorAll(
      ".section-title, .card, .exp li, .build, .contact-box, .outcome, " +
      ".cs-section, .cs-wide, .cs-wide > .cs-section-title, .gallery > *, .next"
    )].filter((el) => !(el.matches(".cs-wide") && el.querySelector(".gallery")) && !el.closest("[data-scroll]"));
    // Arriving from another page of the site, a page transition may be
    // running, so nothing is hidden for a reveal.
    let internal = false;
    try { internal = document.referrer && new URL(document.referrer).origin === location.origin; } catch (err) {}
    if (!internal && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            en.target.classList.add("is-in");
            io.unobserve(en.target);
          }
        }
      }, { rootMargin: "0px 0px -6% 0px" });
      targets.forEach((el) => {
        if (el.getBoundingClientRect().top > innerHeight * 0.92) {
          const sibs = [...el.parentElement.children].filter((c) => c.matches(el.tagName));
          el.style.setProperty("--d", `${(sibs.indexOf(el) % 2) * 90}ms`);
          el.classList.add("reveal");
          io.observe(el);
        }
      });
      addEventListener("beforeprint", () => targets.forEach((el) => el.classList.add("is-in")));
    }

    /* ---------- Hero screens: follow the pointer, spread on scroll ---------- */
    const stage = document.querySelector(".hero-stage");
    const hero = document.querySelector(".hero");
    if (stage && hero) {
      let tx = 0, ty = 0, x = 0, y = 0;
      if (finePointer) {
        hero.addEventListener("pointermove", (ev) => {
          const r = stage.getBoundingClientRect();
          tx = Math.max(-1, Math.min(1, (ev.clientX - (r.left + r.width / 2)) / (r.width / 1.2)));
          ty = Math.max(-1, Math.min(1, (ev.clientY - (r.top + r.height / 2)) / (r.height / 1.2)));
        });
        hero.addEventListener("pointerleave", () => { tx = 0; ty = 0; });
      }
      const tick = () => {
        x = lerp(x, tx, 0.08);
        y = lerp(y, ty, 0.08);
        const s = Math.min(1, scrollY / Math.max(1, hero.offsetHeight));
        stage.style.setProperty("--mx", x.toFixed(4));
        stage.style.setProperty("--my", y.toFixed(4));
        stage.style.setProperty("--sy", s.toFixed(4));
        requestAnimationFrame(tick);
      };
      tick();
    }

  }

  if (!calm && finePointer) {
    /* ---------- Card tilt ---------- */
    document.querySelectorAll(".card").forEach((card) => {
      const cover = card.querySelector(".cover");
      if (!cover) return;
      card.addEventListener("pointermove", (ev) => {
        const r = cover.getBoundingClientRect();
        const px = (ev.clientX - r.left) / r.width - 0.5;
        const py = (ev.clientY - r.top) / r.height - 0.5;
        cover.style.setProperty("--rx", `${(-py * 5).toFixed(2)}deg`);
        cover.style.setProperty("--ry", `${(px * 7).toFixed(2)}deg`);
        cover.style.setProperty("--gx", `${((px + 0.5) * 100).toFixed(1)}%`);
        cover.style.setProperty("--gy", `${((py + 0.5) * 100).toFixed(1)}%`);
      });
      card.addEventListener("pointerleave", () => {
        cover.style.setProperty("--rx", "0deg");
        cover.style.setProperty("--ry", "0deg");
      });
    });

    /* ---------- Magnetic buttons ---------- */
    document.querySelectorAll(".btn").forEach((btn) => {
      btn.addEventListener("pointermove", (ev) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty("--tx", `${((ev.clientX - r.left - r.width / 2) * 0.18).toFixed(1)}px`);
        btn.style.setProperty("--ty", `${((ev.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`);
      });
      btn.addEventListener("pointerleave", () => {
        btn.style.setProperty("--tx", "0px");
        btn.style.setProperty("--ty", "0px");
      });
    });

    /* ---------- Cursor ----------
       The dot sits exactly on the pointer, so aiming is never off; the ring
       trails it and changes over links, case studies and screen galleries. */
    const cur = document.createElement("div");
    cur.className = "cursor";
    cur.setAttribute("aria-hidden", "true");
    cur.innerHTML = '<span class="cursor-ring"><span class="cursor-label"></span></span><span class="cursor-dot"></span>';
    document.body.append(cur);
    const ring = cur.querySelector(".cursor-ring");
    const dot = cur.querySelector(".cursor-dot");
    const label = cur.querySelector(".cursor-label");
    root.classList.add("has-cursor");

    let mx = -100, my = -100, rx = -100, ry = -100, shown = false;
    addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse") return;
      mx = ev.clientX; my = ev.clientY;
      if (!shown) { rx = mx; ry = my; shown = true; cur.classList.add("on"); }
    }, { passive: true });
    document.addEventListener("pointerleave", () => { shown = false; cur.classList.remove("on"); });
    addEventListener("pointerdown", () => cur.classList.add("down"));
    addEventListener("pointerup", () => cur.classList.remove("down"));

    const setState = (state, text, colour) => {
      cur.dataset.state = state;
      label.textContent = text;
      cur.style.setProperty("--c", colour || "");
    };
    document.addEventListener("pointerover", (ev) => {
      const t = ev.target;
      const card = t.closest(".card, .show");
      if (card) return setState("card", "View", getComputedStyle(card).getPropertyValue("--accent").trim());
      const next = t.closest(".next a");
      if (next) return setState("card", "Next", getComputedStyle(document.body).getPropertyValue("--accent").trim());
      if (t.closest("[data-zoom]")) return setState("card", "Zoom", getComputedStyle(document.body).getPropertyValue("--accent").trim());
      if (t.closest(".phones")) return setState("card", "Scroll", getComputedStyle(document.body).getPropertyValue("--accent").trim());
      if (t.closest("a, button, summary, [role=button]")) return setState("link", "", "");
      setState("", "", "");
    });

    const loop = () => {
      rx = lerp(rx, mx, 0.2);
      ry = lerp(ry, my, 0.2);
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();
  }

  /* ---------- Light and dark toggle ---------- */
  const themeBtn = document.querySelector(".theme-toggle");
  if (themeBtn) {
    const root = document.documentElement;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const current = () => root.dataset.theme || (mq.matches ? "dark" : "light");
    const sync = () => {
      const dark = current() === "dark";
      themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
        m.content = root.dataset.theme ? (dark ? "#0c1019" : "#ffffff") : (m.media.includes("dark") ? "#0c1019" : "#ffffff");
      });
    };
    themeBtn.addEventListener("click", () => {
      const next = current() === "dark" ? "light" : "dark";
      const apply = () => {
        root.dataset.theme = next;
        try { localStorage.setItem("theme", next); } catch (err) {}
        sync();
      };
      // A soft cross-fade where the browser supports it.
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        document.startViewTransition(apply);
      } else {
        apply();
      }
    });
    mq.addEventListener("change", sync);
    sync();
  }

  /* ---------- Case study menu ---------- */
  const toc = document.querySelector(".toc");
  if (toc) {
    const links = [...toc.querySelectorAll("a")];
    const heads = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    const start = document.querySelector(".facts");
    let lastId = "";
    const update = () => {
      toc.classList.toggle("show", start ? start.getBoundingClientRect().bottom < 0 : scrollY > 400);
      let current = heads[0];
      // A section counts once its heading passes a line 35% down the screen.
      // Short sections at the end can never scroll that high, so over the
      // last screen of scrolling the line slides down, reaching the bottom
      // of the screen at the end of the page.
      const left = document.documentElement.scrollHeight - (scrollY + innerHeight);
      const near = Math.min(1, Math.max(0, 1 - left / innerHeight));
      const line = innerHeight * (0.35 + 0.6 * near);
      for (const h of heads) if (h.getBoundingClientRect().top < line) current = h;
      if (!current || current.id === lastId) return;
      lastId = current.id;
      links.forEach((a) => {
        if (a.hash.slice(1) === current.id) {
          a.setAttribute("aria-current", "true");
          // In the top bar, keep the current section's link in view.
          const bar = a.closest("ol");
          if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: a.offsetLeft - 24, behavior: "smooth" });
        } else {
          a.removeAttribute("aria-current");
        }
      });
    };
    let queued = false;
    addEventListener("scroll", () => {
      if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); }
    }, { passive: true });
    update();
  }

  /* ---------- Zoomable screens ---------- */
  const shots = [...document.querySelectorAll(".cs-shot img, .gallery img")];
  if (shots.length && window.HTMLDialogElement) {
    const dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.setAttribute("aria-label", "Screen viewer");
    dlg.innerHTML =
      '<figure class="lb-figure"><img alt=""><figcaption></figcaption></figure>' +
      '<p class="lb-count" aria-live="polite"></p>' +
      '<button class="lb-btn lb-close" type="button" aria-label="Close">✕</button>' +
      '<button class="lb-btn lb-prev" type="button" aria-label="Previous screen">←</button>' +
      '<button class="lb-btn lb-next" type="button" aria-label="Next screen">→</button>';
    document.body.append(dlg);
    const img = dlg.querySelector("img");
    const cap = dlg.querySelector("figcaption");
    const count = dlg.querySelector(".lb-count");
    dlg.classList.toggle("lb-single", shots.length < 2);
    let at = 0, opener = null;

    const show = (i) => {
      at = (i + shots.length) % shots.length;
      const s = shots[at];
      img.src = s.currentSrc || s.src;
      img.alt = s.alt;
      const fc = s.closest("figure") && s.closest("figure").querySelector("figcaption");
      cap.textContent = fc ? fc.textContent : "";
      count.textContent = `${at + 1} of ${shots.length}`;
    };
    const open = (i) => {
      opener = shots[i];
      show(i);
      root.classList.add("lb-open");
      root.classList.remove("has-cursor");
      dlg.showModal();
    };
    dlg.addEventListener("close", () => {
      root.classList.remove("lb-open");
      if (document.querySelector(".cursor")) root.classList.add("has-cursor");
      if (opener) opener.focus();
    });

    shots.forEach((s, i) => {
      s.dataset.zoom = "";
      s.tabIndex = 0;
      s.setAttribute("role", "button");
      s.setAttribute("aria-label", `Open larger: ${s.alt}`);
      s.addEventListener("click", () => open(i));
      s.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(i); }
      });
    });
    dlg.querySelector(".lb-close").addEventListener("click", () => dlg.close());
    dlg.querySelector(".lb-prev").addEventListener("click", () => show(at - 1));
    dlg.querySelector(".lb-next").addEventListener("click", () => show(at + 1));
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg || ev.target.classList.contains("lb-figure")) dlg.close();
    });
    dlg.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowLeft") show(at - 1);
      if (ev.key === "ArrowRight") show(at + 1);
    });
    let sx = null;
    dlg.addEventListener("touchstart", (ev) => { sx = ev.touches[0].clientX; }, { passive: true });
    dlg.addEventListener("touchend", (ev) => {
      if (sx === null) return;
      const dx = ev.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
      sx = null;
    });
  }
}
