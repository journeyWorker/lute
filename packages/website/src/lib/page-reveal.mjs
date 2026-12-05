// Page arrival without the browser's cross-document view transition.
//
// `@view-transition` (styles/motion.css) dissolves one page into the next. The
// browser skips it when the new page is ready to show before it has captured
// the old one, and the first load of a tab has no old page at all; either way
// `pagereveal` reports no transition. In that case the page fades in itself,
// with the same duration and curve as the transition's enter.
//
// Inline in <head> (not a module): `pagereveal` fires at the first rendering
// opportunity, before deferred scripts run.
export const pageReveal = `addEventListener("pagereveal",function(e){if(e.viewTransition)return;var s=getComputedStyle(document.documentElement);document.documentElement.animate([{opacity:0},{opacity:1}],{duration:parseFloat(s.getPropertyValue("--motion-enter"))||240,easing:s.getPropertyValue("--motion-ease-out")||"ease-out"})})`
