// Where downloads are counted by country (counter/ in the site's source). Empty:
// nothing is counted and the map is not shown.
window.downloadCounter = "https://yumima-downloads.yumima.workers.dev";

// On a project's page (<script src="/count.js" data-project="finterm">): a click on a
// package says "one more of finterm", once a page view. The download itself goes to
// GitHub as before, whether or not this is heard. Not for who asks not to be tracked.
(function () {
  var project = document.currentScript.dataset.project, base = window.downloadCounter, said = false;
  if (!project || !base || navigator.globalPrivacyControl || navigator.doNotTrack === "1") return;
  function clicked(e) {
    var link = e.target.closest && e.target.closest('a[href*="/releases/download/"]');
    if (!link || said || (e.type === "auxclick" && e.button !== 1)) return;
    said = true;
    var url = base + "/hit?p=" + project;
    if (!(navigator.sendBeacon && navigator.sendBeacon(url))) fetch(url, { method: "POST", mode: "no-cors", keepalive: true }).catch(function () {});
  }
  document.addEventListener("click", clicked);
  document.addEventListener("auxclick", clicked);
})();
