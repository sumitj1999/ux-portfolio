/* Home page: motion tied to scroll progress, not one-off fade-ins.
   Each frame reads positions once and writes a few CSS variables;
   the stylesheet turns those into transforms. Off under reduced motion. */
{
  const root = document.documentElement;
  const body = document.body;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Nav pill (a small hover detail, kept even in calm mode) ---------- */
  const navList = document.querySelector(".site-nav ul");
  if (navList && matchMedia("(hover: hover)").matches) {
    navList.style.isolation = "isolate";
    const pill = document.createElement("span");
    pill.className = "nav-pill";
    pill.setAttribute("aria-hidden", "true");
    navList.prepend(pill);
    navList.querySelectorAll("a").forEach((a) => {
      a.addEventListener("pointerenter", () => {
        const r = a.getBoundingClientRect();
        const l = navList.getBoundingClientRect();
        pill.style.setProperty("--x", `${r.left - l.left - 12}px`);
        pill.style.setProperty("--w", `${r.width + 24}px`);
        pill.classList.add("on");
      });
    });
    navList.addEventListener("pointerleave", () => pill.classList.remove("on"));
  }

  if (!calm) {
    body.classList.add("motion");

    const hero = document.querySelector(".hero");
    const shows = [...document.querySelectorAll(".show")];
    const exp = document.querySelector(".home .exp");
    const rows = exp ? [...exp.querySelectorAll("li")] : [];
    const band = document.querySelector(".band");

    let vh = innerHeight;
    addEventListener("resize", () => { vh = innerHeight; frame(); });

    const frame = () => {
      /* Hero sinks back as the sheet slides over it */
      if (hero) {
        const h = clamp(scrollY / (hero.offsetHeight + hero.offsetTop));
        hero.style.setProperty("--h", h.toFixed(4));
      }

      /* Case studies: how far the next card has covered this one, and
         this card's own pass through the screen for the screen parallax */
      const tops = shows.map((s) => s.getBoundingClientRect());
      shows.forEach((s, i) => {
        const r = tops[i];
        const py = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);
        s.style.setProperty("--py", py.toFixed(4));
        let p = 0;
        const next = tops[i + 1];
        if (next) p = clamp(1 - (next.top - r.top) / Math.max(1, r.height));
        s.style.setProperty("--p", p.toFixed(4));
      });

      /* Experience: lines draw across between 90% and 55% of the screen */
      if (exp) {
        const t0 = exp.getBoundingClientRect().top;
        exp.style.setProperty("--d0", clamp((vh * 0.92 - t0) / (vh * 0.3)).toFixed(4));
        rows.forEach((li) => {
          const b = li.getBoundingClientRect().bottom;
          li.style.setProperty("--d", clamp((vh * 0.92 - b) / (vh * 0.3)).toFixed(4));
        });
      }

      /* Contact band opens to full width as it reaches the middle */
      if (band) {
        const t = band.getBoundingClientRect().top;
        band.style.setProperty("--o", clamp((vh - t) / (vh * 0.6)).toFixed(4));
      }
    };

    let queued = false;
    addEventListener("scroll", () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; frame(); });
    }, { passive: true });
    frame();
    addEventListener("beforeprint", () => body.classList.remove("motion"));
    addEventListener("afterprint", () => body.classList.add("motion"));
  }

  /* ---------- Show cards: the screens turn toward the pointer in 3D,
     and a soft sheen follows it across the card ---------- */
  if (!calm && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".show").forEach((s) => {
      const card = s.querySelector(".show-card");
      const media = s.querySelector(".show-media");
      const imgs = [...media.querySelectorAll("img")];
      s.addEventListener("pointermove", (ev) => {
        const c = card.getBoundingClientRect();
        card.style.setProperty("--sx", `${ev.clientX - c.left}px`);
        card.style.setProperty("--sy", `${ev.clientY - c.top}px`);
        const r = media.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5;
        const y = (ev.clientY - r.top) / r.height - 0.5;
        imgs.forEach((im, k) => {
          const f = k ? 1.6 : 1;
          im.style.rotate = `${(-y).toFixed(3)} ${x.toFixed(3)} 0 ${(Math.hypot(x, y) * 9 * f).toFixed(2)}deg`;
        });
        media.style.translate = `${(x * 8).toFixed(1)}px ${(y * 6).toFixed(1)}px`;
      });
      s.addEventListener("pointerleave", () => {
        media.style.translate = "0 0";
        imgs.forEach((im) => { im.style.rotate = "0 1 0 0deg"; });
      });
      media.style.transition = "translate 0.6s cubic-bezier(0.2, 0.7, 0.1, 1)";
    });
  }
}
