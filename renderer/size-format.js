// What a KB, MB and GB are on this computer, for every size the app shows. macOS counts them in
// powers of 1000, as Finder does; Windows and Linux in powers of 1024, as Explorer and the Linux
// file managers' defaults do. Each place that shows a size divides by these and keeps its own
// rounding. [B-706]
(function (root) {
  function sizeUnits(platform) {
    const k = platform === 'darwin' ? 1000 : 1024;
    return { K: k, M: k * k, G: k * k * k };
  }
  const platform = (root.electronAPI && root.electronAPI.platform) || '';
  root.SIZE = sizeUnits(platform);
  root.sizeUnits = sizeUnits;
  if (typeof module !== 'undefined' && module.exports) module.exports = { sizeUnits };
}(typeof window !== 'undefined' ? window : globalThis));
