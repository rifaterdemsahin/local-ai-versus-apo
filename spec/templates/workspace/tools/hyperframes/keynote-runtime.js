      // v6 keynote runtime: every beat and a-* element is driven from data-* times written by the generator.
      gsap.registerPlugin(MotionPathPlugin);
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      const num = (el, k) => parseFloat(el.dataset[k]);
      const all = (root, sel) => Array.from(root.querySelectorAll(sel));
      tl.fromTo("#progress-fill", { scaleX: 0 }, { scaleX: 1, duration: __TOTAL__, ease: "none" }, 0);

      document.querySelectorAll(".scene").forEach((scene) => {
        const sStart = parseFloat(scene.dataset.start), sDur = parseFloat(scene.dataset.duration);
        tl.fromTo(scene.querySelector(".aroll .cam"), { scale: 1.02 }, { scale: 1.1, duration: sDur, ease: "none" }, sStart);
        tl.fromTo(scene.querySelector(".chapter"), { opacity: 0, x: -20 }, { opacity: 0.85, x: 0, duration: 0.5, ease: "power2.out" }, sStart);

        all(scene, ".beat").forEach((beat) => {
          const a = num(beat, "in"), b = num(beat, "until");
          tl.fromTo(beat, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "power2.out" }, a);
          tl.fromTo(beat, { scale: 0.985 }, { scale: 1.02, duration: b - a, ease: "none" }, a);
          tl.to(beat, { opacity: 0, duration: 0.25, ease: "power2.in" }, b - 0.25);

          const at = (el) => num(el, "at");
          const each = (sel, fn) => all(beat, sel).forEach(fn);
          each(".a-fade", (el) => tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power1.out" }, at(el)));
          each(".a-rise", (el) => tl.fromTo(el, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, at(el)));
          each(".a-pop", (el) => tl.fromTo(el, { opacity: 0, scale: 0.4, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2.2)" }, at(el)));
          each(".a-left", (el) => tl.fromTo(el, { opacity: 0, x: -160 }, { opacity: 1, x: 0, duration: 0.55, ease: "power3.out" }, at(el)));
          each(".a-right", (el) => tl.fromTo(el, { opacity: 0, x: 160 }, { opacity: 1, x: 0, duration: 0.55, ease: "power3.out" }, at(el)));
          each(".a-zoom", (el) => { tl.fromTo(el, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.55, ease: "power3.out" }, at(el)); });
          each(".a-draw", (el) => tl.fromTo(el, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: num(el, "dur") || 0.8, ease: "power2.inOut" }, at(el)));
          each(".a-strike", (el) => tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: 0.35, ease: "power2.out" }, at(el)));
          each(".a-out", (el) => tl.to(el, { opacity: 0, duration: 0.3, ease: "power1.in" }, num(el, "out")));
          each(".a-light", (el) => tl.to(el, { fill: "__AMBER__", duration: 0.3, ease: "power1.out" }, at(el)));
          each(".a-type", (el) => tl.fromTo(el, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.35, ease: "power2.out" }, at(el)));
          each(".a-burst", (el) => tl.fromTo(el, { opacity: 0, scale: 0.2, y: 120, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: "back.out(1.8)" }, at(el)));
          each(".a-drop", (el) => tl.fromTo(el, { opacity: 0, y: -140 }, { opacity: 1, y: 0, duration: 0.55, ease: "bounce.out" }, at(el)));
          each(".a-shrink", (el) => tl.fromTo(el, { scale: 1, opacity: 1, transformOrigin: "50% 50%" }, { scale: 0.45, opacity: 0.35, duration: 1.2, ease: "power2.inOut" }, at(el)));
          each(".a-spin", (el) => tl.fromTo(el, { rotation: -120, opacity: 0, transformOrigin: "50% 50%" }, { rotation: 0, opacity: 1, duration: 0.8, ease: "back.out(1.6)" }, at(el)));
          each(".a-ring", (el) => {
            tl.fromTo(el, { opacity: 0, scale: 0.5, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.35 }, at(el));
            tl.fromTo(el, { rotation: -10 }, { rotation: 10, duration: 0.07, repeat: 11, yoyo: true, ease: "none", immediateRender: false }, at(el) + 0.35);
            tl.to(el, { rotation: 0, duration: 0.1 }, at(el) + 1.2);
          });
          each(".a-flame", (el) => {
            tl.fromTo(el, { opacity: 0, scaleY: 0.2, transformOrigin: "50% 100%" }, { opacity: 1, scaleY: 1, duration: 0.6, ease: "back.out(2)" }, at(el));
            tl.to(el, { scaleY: 1.08, scaleX: 0.95, duration: 0.25, repeat: 7, yoyo: true, ease: "sine.inOut" }, at(el) + 0.6);
          });
          each(".a-blink", (el) => tl.to(el, { opacity: 0.15, duration: 0.45, repeat: Math.max(1, Math.floor((b - at(el)) / 0.45) - 1), yoyo: true, ease: "none" }, at(el)));
          each(".a-pulse", (el) => tl.fromTo(el, { attr: { cx: 560 }, opacity: 0 }, { attr: { cx: 1040 }, opacity: 1, duration: 0.9, ease: "power1.in" }, at(el)));
          each(".a-door", (el) => tl.fromTo(el, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.5, ease: "power2.out" }, at(el)));
          each(".a-gather", (el) => tl.fromTo(el, { x: num(el, "dx"), y: num(el, "dy"), opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.9, ease: "power3.out" }, at(el)));
          each(".a-slide", (el) => tl.fromTo(el, { x: 0, y: 0 }, { x: num(el, "dx"), y: num(el, "dy"), duration: 1.6, ease: "power2.inOut" }, at(el)));
          each(".a-pack", (el) => {
            tl.fromTo(el, { opacity: 0, y: -60 }, { opacity: 1, y: 0, duration: 0.35 }, at(el));
            tl.to(el, { x: num(el, "dx"), y: 260, scale: 0.4, opacity: 0, duration: 0.6, ease: "power2.in" }, at(el) + 0.6);
          });
          each(".a-lid", (el) => {
            const lid = beat.querySelector(el.dataset.target);
            if (el.dataset.open) tl.fromTo(lid, { rotation: 0, y: 0, transformOrigin: "100% 100%" }, { rotation: 70, y: -20, duration: 0.45, ease: "back.out(2)" }, at(el));
            else tl.fromTo(lid, { rotation: 70, y: -20, transformOrigin: "100% 100%" }, { rotation: 0, y: 0, duration: 0.45, ease: "bounce.out" }, at(el));
          });
          each(".a-count", (el) => {
            const o = { v: 0 }, to = num(el, "to"), sep = el.dataset.sep;
            const fmt = (n) => (sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : String(n));
            tl.fromTo(o, { v: 0 }, { v: to, duration: num(el, "dur") || 1.5, ease: "power2.out", onUpdate: () => { el.textContent = fmt(Math.round(o.v)); } }, at(el));
          });
          each(".a-motion", (el) => {
            const laps = num(el, "laps") || 1, yoyo = num(el, "yoyo") || 0;
            const path = beat.querySelector(el.dataset.path);
            tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.2 }, at(el));
            tl.fromTo(el, { motionPath: { path, align: path, alignOrigin: [0.5, 0.5], autoRotate: !yoyo, start: 0, end: 0 } },
              { motionPath: { path, align: path, alignOrigin: [0.5, 0.5], autoRotate: !yoyo, start: 0, end: laps }, duration: num(el, "dur"), ease: "power1.inOut", repeat: yoyo, yoyo: !!yoyo }, at(el));
          });
          each(".a-drive", (el) => tl.fromTo(el, { x: num(el, "from") }, { x: 0, duration: 1.1, ease: "power3.out" }, at(el)));
          each(".a-skyline", (el) => tl.fromTo(el, { opacity: 0, y: 120 }, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" }, at(el)));
          each(".a-converge", (el) => tl.fromTo(el, { opacity: 1, scale: 1.4 }, { opacity: 0, scale: 0.2, duration: 0.7, ease: "power3.in" }, at(el)));
          each(".a-feed", (el) => {
            const col = el.querySelector(".feed-col");
            tl.fromTo(col, { y: 0 }, { y: -2900, duration: Math.max(0.6, num(el, "stop") - at(el) + 0.5), ease: "power2.out" }, at(el));
            tl.to(col, { y: -2450, duration: Math.max(0.4, b - num(el, "back")), ease: "power1.inOut" }, num(el, "back"));
          });
        });

        all(scene, ".sub-line").forEach((line) => {
          const a = num(line, "in"), b = num(line, "until");
          tl.fromTo(line, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.12, ease: "power2.out" }, a);
          tl.to(line, { opacity: 0, duration: 0.1, ease: "power1.in" }, b - 0.1);
          all(line, ".sub-w").forEach((w) => {
            tl.to(w, { color: "__AMBER__", duration: 0.06 }, num(w, "at"));
            if (w.dataset.off) tl.to(w, { color: "#ffffff", duration: 0.06 }, num(w, "off"));
          });
        });
      });
      window.__timelines["main"] = tl;
      tl.seek(0);
