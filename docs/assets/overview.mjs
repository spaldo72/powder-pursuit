function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

export function renderOverview(overview) {
  document.getElementById('overview-title').textContent = overview.title;
  document.getElementById('overview-subtitle').textContent = overview.subtitle;
  const story = document.getElementById('story');

  const comparisons = overview.comparisons ?? [];
  if (comparisons.length) {
    add(story, 'h3', 'Route comparison');
    const routes = [
      ...comparisons.filter((route) => route.status === 'selected'),
      ...comparisons.filter((route) => route.status !== 'selected'),
    ];
    for (const route of routes) {
      const card = add(story, 'div', '');
      card.className = 'route-card';
      // Older snapshots prefix descriptive names with a comparison letter.
      add(card, 'h4', route.option.replace(/^(?:Option\s+)?[A-Z]\s+[—–-]\s+/i, ''));
      if (route.status === 'selected') {
        card.classList.add('selected');
        add(card, 'span', 'Selected').className = 'route-status';
      } else if (route.status === 'provisional') {
        add(card, 'span', 'Provisional').className = 'route-status';
      }
      add(card, 'p', route.summary);
    }
    add(story, 'p', 'Route summaries reflect the original Live Planning assessment.').className =
      'muted';
  }

  for (const section of overview.sections) {
    add(story, 'h3', section.title);
    add(story, 'p', section.body);
  }

  if (overview.images?.length) {
    add(story, 'h3', 'Mountains along the route');
    add(story, 'p', 'Historical photographs with credits and licenses below.');
    const gallery = add(story, 'div', '');
    gallery.className = 'gallery';
    for (const image of overview.images) {
      const figure = add(gallery, 'figure', '');
      const img = document.createElement('img');
      const file = encodeURIComponent(image.file.replaceAll(' ', '_'));
      img.alt = image.title + ' — ' + image.caption;
      img.loading = 'lazy';
      img.addEventListener('error', () => { img.hidden = true; });
      img.src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + file + '?width=960';
      figure.append(img);

      const caption = add(figure, 'figcaption', '');
      add(caption, 'strong', image.title);
      add(caption, 'div', image.caption);
      add(caption, 'div', 'Photo: ' + image.credit + ' · resized for display, otherwise unchanged');
      add(caption, 'a', 'Source photo').href = 'https://commons.wikimedia.org/wiki/File:' + file;
      caption.append(document.createTextNode(' · '));
      add(caption, 'a', 'CC ' + image.license.toUpperCase()).href =
        'https://creativecommons.org/licenses/' + image.license + '/';
    }
  }

  for (const chart of overview.charts ?? []) {
    const section = add(story, 'section', '');
    section.className = 'chart-panel';
    add(section, 'h3', chart.title.replace(/^Option [A-Z] trip mix$/i, 'Trip mix'));
    add(section, 'p', chart.note);
    if (chart.points.length) {
      const bars = add(section, 'ul', '');
      bars.className = 'bars';
      const max = Math.max(1, ...chart.points.map((point) => point.value));
      for (const point of chart.points) {
        const row = add(bars, 'li', '');
        add(row, 'span', point.label);
        const track = add(row, 'div', '');
        track.className = 'bartrack';
        track.setAttribute('aria-hidden', 'true');
        const bar = add(track, 'div', '');
        bar.className = 'barfill';
        bar.style.width = (100 * point.value / max) + '%';
        add(row, 'strong', String(point.value));
      }
      add(section, 'p', 'Units: ' + chart.unit);
    }
    add(section, 'p', 'Source: ' + chart.source);
  }

  add(story, 'p', overview.note);
}
