import { pool, readQuery } from '../config/db.js'

const parseJson = (value, fallback = []) => {
  if (Array.isArray(value)) return value
  if (typeof value !== 'string') return fallback
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

export async function hydrateMovies(rows, executor = pool) {
  if (!rows.length) return []
  const ids = rows.map((movie) => movie.id)
  const placeholders = ids.map(() => '?').join(',')
  const [genreRows] = await readQuery(
    `SELECT mg.movie_id, g.name FROM movie_genres mg JOIN genres g ON g.id = mg.genre_id WHERE mg.movie_id IN (${placeholders}) ORDER BY g.name`,
    ids,
    executor,
  )
  const [categoryRows] = await readQuery(
    `SELECT mc.movie_id, c.slug FROM movie_categories mc JOIN categories c ON c.id = mc.category_id WHERE mc.movie_id IN (${placeholders}) ORDER BY c.slug`,
    ids,
    executor,
  )
  const genresByMovie = new Map()
  for (const row of genreRows) {
    const list = genresByMovie.get(row.movie_id) || []
    list.push(row.name)
    genresByMovie.set(row.movie_id, list)
  }
  const categoriesByMovie = new Map()
  for (const row of categoryRows) {
    const list = categoriesByMovie.get(row.movie_id) || []
    list.push(row.slug)
    categoriesByMovie.set(row.movie_id, list)
  }

  return rows.map((row) => {
    const categories = categoriesByMovie.get(row.id) || ['international']
    const kind = row.type || 'movie'
    const category = categories[0]
    return {
      id: row.id,
      title: row.title,
      year: Number(row.release_year),
      rating: Number(row.rating),
      duration: `${Math.floor(row.duration_minutes / 60)}h ${String(row.duration_minutes % 60).padStart(2, '0')}m`,
      durationMinutes: Number(row.duration_minutes),
      genres: genresByMovie.get(row.id) || [],
      type: kind === 'series' ? 'series' : category,
      kind,
      region: category,
      poster: row.poster_url || '',
      posterPublicId: row.poster_public_id,
      backdrop: row.backdrop_url || '',
      backdropPublicId: row.backdrop_public_id,
      videoUrl: row.video_url || undefined,
      videoPublicId: row.video_public_id,
      trailerUrl: row.trailer_url || undefined,
      trailerPublicId: row.trailer_public_id,
      description: row.description,
      cast: parseJson(row.cast_json),
      director: row.director || '',
      narrator: row.narrator || undefined,
      views: Number(row.views),
      subtitles: parseJson(row.subtitles_json, [row.language]),
      published: row.publication_status === 'published',
      uploadStatus: row.upload_status,
      language: row.language,
      country: row.country || '',
      ageRating: row.age_rating || '',
      featured: Boolean(row.is_featured),
      accessType: row.access_type,
      createdAt: new Date(row.created_at).getTime(),
      publishedAt: row.published_at ? new Date(row.published_at).getTime() : undefined,
      sourceFile: row.source_file_name ? { name: row.source_file_name, size: Number(row.source_file_size || 0) } : undefined,
      failureReason: row.failure_reason || undefined,
    }
  })
}

export async function getMovieById(id, executor = pool) {
  const [rows] = await readQuery('SELECT * FROM movies WHERE id = ? LIMIT 1', [id], executor)
  if (!rows[0]) return null
  return (await hydrateMovies(rows, executor))[0]
}

export async function replaceRelations(connection, movieId, genres, categorySlug) {
  await connection.execute('DELETE FROM movie_genres WHERE movie_id = ?', [movieId])
  await connection.execute('DELETE FROM movie_categories WHERE movie_id = ?', [movieId])
  for (const name of [...new Set(genres)]) {
    await connection.execute('INSERT INTO genres (name) VALUES (?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)', [name])
    const [[genre]] = await connection.execute('SELECT id FROM genres WHERE name = ? LIMIT 1', [name])
    await connection.execute('INSERT INTO movie_genres (movie_id, genre_id) VALUES (?, ?)', [movieId, genre.id])
  }

  await connection.execute(
    'INSERT INTO categories (name, slug) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
    [categorySlug[0].toUpperCase() + categorySlug.slice(1), categorySlug],
  )
  const [[category]] = await connection.execute('SELECT id FROM categories WHERE slug = ? LIMIT 1', [categorySlug])
  await connection.execute('INSERT INTO movie_categories (movie_id, category_id) VALUES (?, ?)', [movieId, category.id])
}

export function cloudinaryAssets(movie) {
  return [
    [movie.video_public_id, 'video'],
    [movie.trailer_public_id, 'video'],
    [movie.poster_public_id, 'image'],
    [movie.backdrop_public_id, 'image'],
  ].filter(([publicId]) => publicId)
}
