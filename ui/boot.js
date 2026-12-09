// Runs before the page is drawn, so a saved theme never flashes in late.
try {
  const saved = JSON.parse(localStorage.getItem('token-speed/v1'));
  if (saved?.theme) document.documentElement.dataset.theme = saved.theme;
} catch {
  // No saved settings; the default theme applies.
}
