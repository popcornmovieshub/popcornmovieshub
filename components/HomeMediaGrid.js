const resolvePoster = (item) => {
  const raw = item?.poster_url || item?.poster_path;
  if (!raw) return null;
  if (raw.startsWith('http')) {
    return raw.replace(/\/t\/p\/(original|w1280|w780|w500)\//, '/t/p/w342/');
  }
  return `https://image.tmdb.org/t/p/w342${raw.startsWith('/') ? '' : '/'}${raw}`;
};
