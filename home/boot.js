/* sets the theme before anything is drawn */
{
  let s = 'Dawn'; try { s = localStorage.getItem('dash.skin') || s } catch {}
  if (!['Dawn', 'Pacific', 'Radar', 'Glasshouse', 'Salt'].includes(s)) s = 'Dawn';
  document.documentElement.dataset.skin = s;
  document.documentElement.dataset.surf = s === 'Pacific' || s === 'Glasshouse' ? 'light' : 'dark';
}
