// Notion splits text into several segments when part of it is bold or linked
const plain = (prop) =>
  (prop?.rich_text || []).map((t) => t.plain_text).join('');

export default async function handler(req, res) {
  try {
    const response = await fetch(
      `https://api.notion.com/v1/databases/${process.env.NOTION_DB_ID}/query`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.NOTION_TOKEN}`,
          'Notion-Version': '2022-06-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filter: {
            property: '\uAC8C\uC2DC',
            checkbox: { equals: true },
          },
          sorts: [{ property: '\uB0A0\uC9DC', direction: 'descending' }],
          page_size: 3,
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Notion API error: ${response.status}`);
    }

    const data = await response.json();

    const reports = data.results.map((page) => {
      const props = page.properties;

      // Find title property (type: 'title')
      let title = '';
      for (const key of Object.keys(props)) {
        if (props[key].type === 'title' && props[key].title.length > 0) {
          title = props[key].title.map((t) => t.plain_text).join('');
          break;
        }
      }

      // Date
      const dateRaw = props['\uB0A0\uC9DC']?.date?.start || '';
      const date = dateRaw ? dateRaw.replace(/-/g, '.') : '';

      // Category
      const category = props['\uC120\uD0DD']?.select?.name || '';

      // Full text for the popup
      const excerpt = plain(props['Summary']);

      // Short summary for the card (empty on older posts)
      const brief = plain(props['한줄요약']);

      // English fields
      const titleEn = plain(props['Title_EN']) || title;
      const excerptEn = plain(props['Summary_EN']) || excerpt;
      const briefEn = plain(props['한줄요약_EN']);

      return { title, titleEn, date, category, brief, briefEn, excerpt, excerptEn };
    });

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
    res.status(200).json(reports);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
}
