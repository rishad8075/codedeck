function slugify(text = '') {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function uniqueSlug(text, suffix) {
  return `${slugify(text)}-${suffix}`.replace(/-+/g, '-');
}

module.exports = { slugify, uniqueSlug };
