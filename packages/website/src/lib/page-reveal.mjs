// How a page arrives and leaves.
//
// Where the browser supports cross-document view transitions, `@view-transition`
// (styles/motion.css) dissolves one page into the next. The browser skips it
// when the new page is ready before the old one was captured, and the first
// load of a tab has no old page. In those cases `pagereveal` reports no
// transition and the page fades in itself, with the same duration and curve as
// the transition's enter.
//
// Where it is not supported at all (Firefox: no `PageRevealEvent`) there is no
// transition to lean on either way, so the page does both halves itself: it
// fades in on arrival, and a plain link click fades the page out first and then
// navigates. Durations and curves are read from the motion tokens
// (`--motion-enter`, `--motion-exit`, `--motion-ease-*`), so reduced motion
// shortens them with no code of its own.
//
// Inline in <head> (not a module): `pagereveal` fires at the first rendering
// opportunity, before deferred scripts run.
function pageMotion() {
  var root = document.documentElement;
  var token = function (name, fallback) {
    var value = getComputedStyle(root).getPropertyValue(name).trim();
    return value === "" ? fallback : value;
  };
  // Built CSS may write 240ms as .24s.
  var ms = function (name, fallback) {
    var value = token(name, "");
    var number = parseFloat(value);
    if (!number) return fallback;
    return /[^m]s$/.test(value) ? number * 1000 : number;
  };
  var fadeIn = function () {
    return root.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: ms("--motion-enter", 240),
      easing: token("--motion-ease-out", "ease-out"),
    });
  };

  if ("PageRevealEvent" in window) {
    addEventListener("pagereveal", function (event) {
      if (!event.viewTransition) fadeIn();
    });
    return;
  }

  // Arrival. An animation only takes hold on the next frame, and the first
  // paint can come before that: the page is first made transparent right
  // here, before anything is drawn, and the fade then runs over that. Every
  // way out (finished, cancelled, a failure, a hard timeout) puts opacity
  // back, so a page can never stay invisible. Without scripting none of this
  // runs and the page is simply shown.
  // The tokens are not loaded while <head> is still being read, so the fade
  // starts on the fallback duration and is corrected once styles are in.
  var arriving;
  var visible = function () {
    root.style.opacity = "";
  };
  try {
    root.style.opacity = "0";
    arriving = fadeIn();
    arriving.addEventListener("finish", visible);
    arriving.addEventListener("cancel", visible);
    setTimeout(visible, 1500);
    document.addEventListener("DOMContentLoaded", function () {
      if (arriving.playState === "running") {
        arriving.effect.updateTiming({
          duration: ms("--motion-enter", 240),
          easing: token("--motion-ease-out", "ease-out"),
        });
      }
    });
  } catch (error) {
    visible();
  }

  // Back and forward restore the page as it was left: show it, not the fade.
  addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    leaving = false;
    visible();
    root.getAnimations().forEach(function (animation) {
      animation.cancel();
    });
  });

  // Departure: a plain left click on a same-origin link to another page.
  var leaving = false;
  document.addEventListener("click", function (event) {
    if (leaving || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (link === null) return;
    if (link.target !== "" && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;
    var url = new URL(link.href, location.href);
    if (url.origin !== location.origin || (url.protocol !== "http:" && url.protocol !== "https:"))
      return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    event.preventDefault();
    leave(function () {
      location.assign(url.href);
    });
  });

  // The language select navigates by assigning the path (Starlight); do the
  // same after the exit, ahead of Starlight's own handler.
  document.addEventListener(
    "change",
    function (event) {
      var select = event.target;
      if (
        leaving ||
        !(select instanceof HTMLSelectElement) ||
        select.closest("starlight-lang-select") === null
      )
        return;
      event.stopImmediatePropagation();
      leave(function () {
        location.pathname = select.value;
      });
    },
    true,
  );

  function leave(go) {
    leaving = true;
    var duration = ms("--motion-exit", 140);
    var exit = root.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: duration,
      easing: token("--motion-ease-in", "ease-in"),
      fill: "forwards",
    });
    // Never wait longer than the exit itself.
    var done = false;
    var navigate = function () {
      if (done) return;
      done = true;
      go();
    };
    exit.finished.then(navigate, navigate);
    setTimeout(navigate, duration);
    // A navigation that never leaves (cancelled, a download) must not strand a faded page.
    setTimeout(function () {
      exit.cancel();
      leaving = false;
    }, duration + 4000);
  }
}

export const pageReveal = `(${pageMotion.toString()})()`;
