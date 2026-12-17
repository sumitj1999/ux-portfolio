/* Case-study depth: screens settle as they arrive and lean toward the
   pointer. Writes CSS variables only; css/depth.css does the rest. */
{
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm) {
    document.body.classList.add("depth");
    const shots = [...document.querySelectorAll(".cs-shot img, .shot img")];
    const clamp = (v) => Math.min(1, Math.max(0, v));

    // --rise: 1 while a screen is low on the screen, 0 once it reaches
    // the middle, so it settles flat as you scroll to it.
    const settle = () => {
      const vh = innerHeight;
      shots.forEach((img) => {
        const r = img.getBoundingClientRect();
        if (r.bottom < -50 || r.top > vh + 50) return;
        img.style.setProperty("--rise", clamp((r.top - vh * 0.45) / (vh * 0.5)).toFixed(3));
      });
    };
    let queued = false;
    addEventListener("scroll", () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; settle(); });
    }, { passive: true });
    addEventListener("resize", settle);
    settle();

    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      shots.forEach((img) => {
        img.addEventListener("pointermove", (ev) => {
          const r = img.getBoundingClientRect();
          const x = (ev.clientX - r.left) / r.width - 0.5;
          const y = (ev.clientY - r.top) / r.height - 0.5;
          img.style.setProperty("--ry", `${(x * 4).toFixed(2)}deg`);
          img.style.setProperty("--rx", `${(-y * 3).toFixed(2)}deg`);
          img.style.setProperty("--sx", x.toFixed(3));
          img.style.setProperty("--sy", y.toFixed(3));
        });
        img.addEventListener("pointerleave", () => {
          ["--rx", "--ry"].forEach((k) => img.style.setProperty(k, "0deg"));
          ["--sx", "--sy"].forEach((k) => img.style.setProperty(k, "0"));
        });
      });
    }
    addEventListener("beforeprint", () => document.body.classList.remove("depth"));
    addEventListener("afterprint", () => document.body.classList.add("depth"));
  }
}
