// Boot: warm the display font, then start on the title screen.
(() => {
  const start = () => BM.start(BM.scenes.title);
  if (document.fonts && document.fonts.load) {
    Promise.race([
      document.fonts.load(`40px ${BM.FONT}`),
      new Promise(r => setTimeout(r, 1200))
    ]).then(start, start);
  } else {
    start();
  }
  BM.canvas.focus();
})();
