export type Category = 'movie' | 'series' | 'african' | 'agasobanuye'

export type Movie = {
  id: string
  title: string
  year: number
  rating: number
  duration: string
  genres: string[]
  type: Category
  poster: string
  backdrop: string
  description: string
  cast: string[]
  director: string
  narrator?: string
  views: number
  subtitles: string[]
  published: boolean
  /** Media pipeline state. Missing means the title shipped with the seed and is ready. */
  uploadStatus?: UploadStatus
  /** Local or hosted playback URL. Seed titles have none and play their backdrop preview. */
  videoUrl?: string
  trailerUrl?: string
  language?: string
  country?: string
  ageRating?: string
  kind?: 'movie' | 'series'
  region?: 'international' | 'african' | 'agasobanuye'
  featured?: boolean
  createdAt?: number
  publishedAt?: number
  sourceFile?: { name: string; size: number }
  failureReason?: string
}

export type UploadStatus = 'uploading' | 'processing' | 'ready' | 'failed'

/** Only published titles whose media is ready are visible to normal users. */
export const isPublic = (m: Movie) => m.published && (m.uploadStatus ?? 'ready') === 'ready'

const CDN = 'https://cdn.magicpatterns.com/patterns/generated-images/'

export const IMG = {
  ironSavanna: CDN + '28da9750-b9f3-4c20-ba1f-76103823e257.jpg',
  lakeKivu: CDN + '3efe559b-3111-434c-ad4f-7629a87aebb5.jpg',
  neonDistrict: CDN + '2e1cfd1d-e8d3-45cf-9a37-dfff5f2f836a.jpg',
  lastDrum: CDN + 'de6329ea-1f4c-4a6c-9c0e-0c4f99ced4ba.jpg',
  nightline: CDN + '1f35dc24-e3b3-403e-b3d7-dd80aa0fba2a.jpg',
  redHorizon: CDN + 'b2f5636d-a236-456f-910e-0b453befd456.jpg',
  umurage: CDN + '92d4295f-8b29-486d-b188-9f5776179f98.jpg',
  streetKings: CDN + 'e9324331-f24c-4dfb-84ab-444c4fe35a08.jpg',
  wedding: CDN + 'cab3dd2d-d2bd-437f-9502-f1be4dbb34ea.jpg',
  shadowProtocol: CDN + '30ce159d-c045-4ee6-b666-b5f9f9db9827.jpg',
  gorilla: CDN + '2e8bf015-10f0-42ed-bfe5-fb4a3ea91a17.jpg',
  heist: CDN + '06444722-4548-4d8b-941a-7fb01e94bd1b.jpg',
  taxi: CDN + '5a1e566a-ca47-499d-a3ad-979c83ef9a5f.jpg',
  frozen: CDN + '39ce50db-3cf4-4602-8f4a-712192b0c0ba.jpg',
  queen: CDN + '7e7ace14-95a9-4302-9855-08e4081b2a58.jpg',
}

export const MOVIES: Movie[] = [
  {
    id: 'iron-savanna', title: 'Iron Savanna', year: 2025, rating: 8.4, duration: '2h 18m',
    genres: ['Action', 'Sci-Fi'], type: 'african', poster: IMG.ironSavanna, backdrop: IMG.ironSavanna,
    description: 'Four guardians of a hidden kingdom must defend its glowing capital when an old rival returns with an army of machines.',
    cast: ['Amani Kariuki', 'Zawadi Nkosi', 'Tendai Moyo', 'Kofi Asante'], director: 'Ngozi Adeyemi', views: 482300, subtitles: ['English', 'Kinyarwanda', 'French'], published: true,
  },
  {
    id: 'lake-kivu', title: 'Morning on Kivu', year: 2024, rating: 8.1, duration: '1h 52m',
    genres: ['Drama'], type: 'african', poster: IMG.lakeKivu, backdrop: IMG.lakeKivu,
    description: 'A fisherman’s daughter takes her late father’s boat out alone, determined to keep the family afloat and the lake’s secrets safe.',
    cast: ['Ineza Uwase', 'Jean-Paul Habimana', 'Clarisse Mukamana'], director: 'Eric Niyonzima', views: 214900, subtitles: ['English', 'Kinyarwanda'], published: true,
  },
  {
    id: 'neon-district', title: 'Neon District', year: 2024, rating: 7.8, duration: '2h 04m',
    genres: ['Thriller', 'Crime'], type: 'agasobanuye', poster: IMG.neonDistrict, backdrop: IMG.neonDistrict, narrator: 'Kaka Bwiza',
    description: 'One rainy night, a courier finds a package he was never meant to open — and a city that wants it back. Narrated in Kinyarwanda.',
    cast: ['Daniel Reyes', 'Mei Lin', 'Oscar Hale'], director: 'Lena Fischer', views: 391200, subtitles: ['Kinyarwanda'], published: true,
  },
  {
    id: 'last-drum', title: 'The Last Drum', year: 2023, rating: 8.6, duration: '1h 47m',
    genres: ['Drama', 'History'], type: 'african', poster: IMG.lastDrum, backdrop: IMG.lastDrum,
    description: 'The village’s final master drummer has one season to pass on rhythms older than memory.',
    cast: ['Baba Mensah', 'Asha Okoro'], director: 'Samuel Otieno', views: 165400, subtitles: ['English', 'Swahili'], published: true,
  },
  {
    id: 'nightline', title: 'Nightline', year: 2025, rating: 7.9, duration: '1h 58m',
    genres: ['Thriller', 'Mystery'], type: 'movie', poster: IMG.nightline, backdrop: IMG.nightline,
    description: 'A transit detective follows a missing commuter into the tunnels beneath the city, where the trains stopped running years ago.',
    cast: ['Sofia Marín', 'Ethan Cole'], director: 'Hana Sato', views: 298700, subtitles: ['English', 'French'], published: true,
  },
  {
    id: 'red-horizon', title: 'Red Horizon', year: 2024, rating: 8.3, duration: '2h 26m',
    genres: ['Sci-Fi', 'Adventure'], type: 'movie', poster: IMG.redHorizon, backdrop: IMG.redHorizon,
    description: 'Stranded on a red world, an engineer has 40 days to signal home before the ringed giant above eclipses her last window.',
    cast: ['Maya Okafor', 'Lucas Brandt'], director: 'Ivan Petrov', views: 356100, subtitles: ['English', 'French', 'Kinyarwanda'], published: true,
  },
  {
    id: 'umurage', title: 'Umurage', year: 2023, rating: 8.0, duration: '1h 40m',
    genres: ['Drama', 'Family'], type: 'african', poster: IMG.umurage, backdrop: IMG.umurage,
    description: 'When a family patriarch returns to the hills he left decades ago, an inheritance tests what home really means.',
    cast: ['Patrick Mugisha', 'Diane Ingabire', 'Kevin Ishimwe'], director: 'Aline Uwimana', views: 187300, subtitles: ['Kinyarwanda', 'English'], published: true,
  },
  {
    id: 'street-kings', title: 'Rooftop Kings', year: 2024, rating: 7.6, duration: '1h 55m',
    genres: ['Crime', 'Drama'], type: 'series', poster: IMG.streetKings, backdrop: IMG.streetKings,
    description: 'Three friends build an empire from a Nairobi rooftop — until loyalty starts costing more than it pays. Season 2 now streaming.',
    cast: ['Brian Ochieng', 'Moses Kamau', 'Felix Wanjiru'], director: 'Wanuri Ndungu', views: 412800, subtitles: ['English', 'Swahili'], published: true,
  },
  {
    id: 'wedding', title: 'Wedding Wahala', year: 2025, rating: 7.4, duration: '1h 38m',
    genres: ['Comedy', 'Romance'], type: 'african', poster: IMG.wedding, backdrop: IMG.wedding,
    description: 'A groom has six hours to recover the wedding gift his best man accidentally sold to the bride’s uncle.',
    cast: ['Tobi Adebayo', 'Kemi Lawal'], director: 'Funke Oladipo', views: 278500, subtitles: ['English'], published: true,
  },
  {
    id: 'shadow-protocol', title: 'Shadow Protocol', year: 2025, rating: 7.7, duration: '2h 10m',
    genres: ['Action'], type: 'agasobanuye', poster: IMG.shadowProtocol, backdrop: IMG.shadowProtocol, narrator: 'Didier Muhire',
    description: 'A disavowed operative fights his way out of a city on fire to expose the agency that burned him. Narrated in Kinyarwanda.',
    cast: ['Jack Harlow', 'Nina Volkova'], director: 'Marcus Wren', views: 503400, subtitles: ['Kinyarwanda'], published: true,
  },
  {
    id: 'gorilla', title: 'Moon over Virunga', year: 2023, rating: 8.2, duration: '1h 33m',
    genres: ['Adventure', 'Family'], type: 'african', poster: IMG.gorilla, backdrop: IMG.gorilla,
    description: 'A young ranger and a silverback form an unlikely bond as poachers close in on the misty forest.',
    cast: ['Eric Nshuti', 'Grace Uwera'], director: 'Claude Mutabazi', views: 145200, subtitles: ['English', 'Kinyarwanda', 'French'], published: true,
  },
  {
    id: 'heist', title: 'Greenlight', year: 2024, rating: 7.5, duration: '1h 59m',
    genres: ['Action', 'Thriller'], type: 'agasobanuye', poster: IMG.heist, backdrop: IMG.heist, narrator: 'Kaka Bwiza',
    description: 'Four specialists, one vault, ninety seconds of darkness. Narrated in Kinyarwanda.',
    cast: ['Carla Ruiz', 'Tom Becker'], director: 'Ava Lindqvist', views: 336900, subtitles: ['Kinyarwanda'], published: true,
  },
  {
    id: 'taxi', title: 'Moto Mayhem', year: 2025, rating: 7.2, duration: '1h 31m',
    genres: ['Comedy'], type: 'african', poster: IMG.taxi, backdrop: IMG.taxi,
    description: 'Kigali’s most unlucky moto driver agrees to deliver a goat across town. The goat has other plans.',
    cast: ['Olivier Nkurunziza', 'Sandrine Umutoni'], director: 'Yves Kabera', views: 221600, subtitles: ['Kinyarwanda', 'English'], published: true,
  },
  {
    id: 'frozen', title: 'Outpost 31', year: 2024, rating: 7.3, duration: '1h 49m',
    genres: ['Horror', 'Sci-Fi'], type: 'series', poster: IMG.frozen, backdrop: IMG.frozen,
    description: 'A research crew at the bottom of the world picks up a signal that should not exist. 8 episodes.',
    cast: ['Ingrid Halvorsen', 'Sam Okoye'], director: 'Jonas Berg', views: 189700, subtitles: ['English'], published: true,
  },
  {
    id: 'queen', title: 'Queen of the Hills', year: 2025, rating: 8.7, duration: '2h 31m',
    genres: ['History', 'Drama'], type: 'series', poster: IMG.queen, backdrop: IMG.queen,
    description: 'The rise of a queen who united a divided kingdom through cunning, courage and an unbreakable vow. 10 episodes.',
    cast: ['Nadia Kamanzi', 'Joseph Rukundo'], director: 'Aline Uwimana', views: 447100, subtitles: ['Kinyarwanda', 'English', 'French'], published: false,
  },
]

export const FEATURED = ['iron-savanna', 'lake-kivu', 'neon-district', 'red-horizon', 'queen']

export const byId = (id: string) => MOVIES.find((m) => m.id === id) ?? MOVIES[0]
export const pick = (ids: string[]) => ids.map(byId)

export const ROWS: { key: string; title: string; ids: string[]; category?: Category | 'all' }[] = [
  { key: 'trending', title: 'Trending Movies', ids: ['iron-savanna', 'red-horizon', 'shadow-protocol', 'nightline', 'queen', 'neon-district', 'last-drum', 'heist'], category: 'all' },
  { key: 'recent', title: 'Recently Added', ids: ['wedding', 'taxi', 'nightline', 'shadow-protocol', 'iron-savanna', 'queen', 'lake-kivu'], category: 'all' },
  { key: 'most', title: 'Most Watched', ids: ['shadow-protocol', 'iron-savanna', 'queen', 'street-kings', 'neon-district', 'red-horizon', 'heist'], category: 'all' },
  { key: 'african', title: 'Popular African Movies', ids: ['iron-savanna', 'last-drum', 'lake-kivu', 'umurage', 'gorilla', 'wedding', 'taxi'], category: 'african' },
  { key: 'agasobanuye', title: 'Agasobanuye Movies', ids: ['shadow-protocol', 'neon-district', 'heist', 'red-horizon', 'nightline'], category: 'agasobanuye' },
  { key: 'action', title: 'Action Movies', ids: ['shadow-protocol', 'iron-savanna', 'heist', 'red-horizon', 'neon-district'], category: 'all' },
  { key: 'comedy', title: 'Comedy Movies', ids: ['wedding', 'taxi', 'umurage', 'gorilla'], category: 'all' },
  { key: 'recommended', title: 'Recommended For You', ids: ['queen', 'last-drum', 'frozen', 'lake-kivu', 'street-kings', 'gorilla', 'nightline'], category: 'all' },
]

export const CONTINUE = [
  { id: 'neon-district', progress: 0.62, left: '47 min left' },
  { id: 'street-kings', progress: 0.3, left: 'S2 · E4 · 38 min left' },
  { id: 'lake-kivu', progress: 0.85, left: '17 min left' },
]

export const CATEGORY_LABEL: Record<string, string> = {
  all: 'All Movies',
  movie: 'Movies',
  series: 'TV Series',
  african: 'African Movies',
  agasobanuye: 'Agasobanuye',
}

export const formatViews = (n: number) =>
  n >= 1_000_000 ? (n / 1_000_000).toFixed(1) + 'M' : n >= 1000 ? Math.round(n / 1000) + 'K' : String(n)

/** Where any screen can send the user. The prototype maps this to a frame. */
export type NavTarget =
  | { to: 'home' }
  | { to: 'browse'; category?: string; query?: string; genre?: string }
  | { to: 'details'; id: string }
  | { to: 'watch'; id: string }
  | { to: 'auth'; mode: 'login' | 'register' }
  | { to: 'profile'; tab?: 'watchlist' | 'history' | 'account' }
  | { to: 'admin' }

export type Nav = (t: NavTarget) => void
