// Loaded before the game, only in the Android app. A web view has no voice, wake lock or printing, so the phone does them.
(() => {
  const phone = window.Phone;
  let id = 0, now;
  const give = (on, name, value) => Object.defineProperty(on, name, { value, configurable: true });
  give(window, 'SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
  give(window, 'speechSynthesis', {
    speak(u) { now = u; phone.speak(++id, u.text, u.rate || 1); },
    cancel() { now = null; phone.hush(); },
  });
  // The phone reports where each word starts, and -1 at the end.
  window.phoneSaid = (which, at) => { if (now && which === id) at < 0 ? now.onend?.() : now.onboundary?.({ charIndex: at }); };
  give(navigator, 'wakeLock', { request: async () => { phone.stayOn(true); return { release: () => phone.stayOn(false) }; } });
  window.print = () => phone.print();
  // The back button closes what is open, then goes to the map, then leaves the game.
  window.phoneBack = () => {
    const settings = document.getElementById('settings'), book = document.getElementById('book'), home = document.getElementById('home');
    if (settings.matches(':popover-open')) settings.hidePopover();
    else if (book.open) book.close();
    else if (home) home.click();
    else return false;
    return true;
  };
})();
