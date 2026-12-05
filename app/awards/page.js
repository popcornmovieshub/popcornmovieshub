import AwardsWinnersClient from '../../components/AwardsWinnersClient';

export const revalidate = 86400;

export const metadata = {
  title: '2026 Celebrity Award Winners — Bollywood, Hollywood & South | PopcornMoviesHub',
  description:
    'Explore 2026 celebrity award winners across Bollywood, Hollywood, and South Indian cinema including Best Actor, Best Actress, and Best Director.',
};

function toPersonSlug(name, id) {
  const clean = String(name || 'celebrity')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${clean}-${id}`;
}

function findTmdbKey() {
  return (
    process.env.TMDB_API_KEY ||
    process.env.NEXT_PUBLIC_TMDB_API_KEY ||
    process.env.TMDB_ACCESS_TOKEN ||
    process.env.TMDB_READ_ACCESS_TOKEN ||
    ''
  );
}

const CELEBRITY_WINNERS = [
  // Bollywood 2026 Honors
  {
    tmdbId: 85034,
    name: 'Ranbir Kapoor',
    industry: 'bollywood',
    awardCeremony: 'Filmfare & IIFA',
    category: 'Best Actor in a Leading Role',
    winningTitle: 'Animal / Ramayana Spotlight',
  },
  {
    tmdbId: 1108120,
    name: 'Alia Bhatt',
    industry: 'bollywood',
    awardCeremony: 'Filmfare & National Honors',
    category: 'Best Actress in a Leading Role',
    winningTitle: 'Jigra & Rocky Aur Rani',
  },
  {
    tmdbId: 1252936,
    name: 'Vikrant Massey',
    industry: 'bollywood',
    awardCeremony: 'Critics & National Honors',
    category: 'Best Actor (Critics Choice)',
    winningTitle: '12th Fail & Sector 36',
  },
  {
    tmdbId: 35742,
    name: 'Shah Rukh Khan',
    industry: 'bollywood',
    awardCeremony: 'IIFA & Global Icon Honor',
    category: 'Best Actor & Lifetime Impact',
    winningTitle: 'Jawan & Dunki',
  },
  {
    tmdbId: 81906,
    name: 'Vidhu Vinod Chopra',
    industry: 'bollywood',
    awardCeremony: 'Filmfare & Critics Honor',
    category: 'Best Director',
    winningTitle: '12th Fail',
  },

  // Hollywood 2026 Honors
  {
    tmdbId: 3490,
    name: 'Adrien Brody',
    industry: 'hollywood',
    awardCeremony: 'Academy Awards & Golden Globes',
    category: 'Best Performance by an Actor',
    winningTitle: 'The Brutalist',
  },
  {
    tmdbId: 1625558,
    name: 'Mikey Madison',
    industry: 'hollywood',
    awardCeremony: 'Academy Awards & BAFTA',
    category: 'Best Performance by an Actress',
    winningTitle: 'Anora',
  },
  {
    tmdbId: 117443,
    name: 'Sean Baker',
    industry: 'hollywood',
    awardCeremony: 'Academy Awards',
    category: 'Best Director',
    winningTitle: 'Anora',
  },
  {
    tmdbId: 2037,
    name: 'Cillian Murphy',
    industry: 'hollywood',
    awardCeremony: 'Academy Awards & BAFTA',
    category: 'Best Actor Winner',
    winningTitle: 'Oppenheimer & Small Things Like These',
  },
  {
    tmdbId: 525,
    name: 'Christopher Nolan',
    industry: 'hollywood',
    awardCeremony: 'Academy Awards & DGA',
    category: 'Best Director & Best Picture',
    winningTitle: 'Oppenheimer',
  },

  // South Indian Cinema 2026 Honors
  {
    tmdbId: 108215,
    name: 'Allu Arjun',
    industry: 'south',
    awardCeremony: 'SIIMA & National Honors',
    category: 'Best Actor (Telugu)',
    winningTitle: 'Pushpa 2: The Rule',
  },
  {
    tmdbId: 565890,
    name: 'Nani',
    industry: 'south',
    awardCeremony: 'SIIMA & Critics Honor',
    category: 'Best Actor (Critics — Telugu)',
    winningTitle: 'Saripodhaa Sanivaaram & Hi Nanna',
  },
  {
    tmdbId: 1071561,
    name: 'Fahadh Faasil',
    industry: 'south',
    awardCeremony: 'SIIMA & State Film Honors',
    category: 'Best Actor (Malayalam)',
    winningTitle: 'Aavesham',
  },
  {
    tmdbId: 1340978,
    name: 'Keerthy Suresh',
    industry: 'south',
    awardCeremony: 'SIIMA Honors',
    category: 'Best Actress (South)',
    winningTitle: 'Dasara & Raghu Thatha',
  },
  {
    tmdbId: 147021,
    name: 'S. S. Rajamouli',
    industry: 'south',
    awardCeremony: 'Global Indian Cinema Honor',
    category: 'Visionary Filmmaker Award',
    winningTitle: 'RRR & SSMB29 Spotlight',
  },
];

async function hydrateWinnerPhotos(list) {
  const key = findTmdbKey();
  if (!key) {
    return list.map((w) => ({
      ...w,
      slug: toPersonSlug(w.name, w.tmdbId),
      photoUrl: null,
    }));
  }

  const isBearer = String(key).length > 45;
  const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};

  return Promise.all(
    list.map(async (winner) => {
      let photoUrl = null;
      try {
        const url = isBearer
          ? `https://api.themoviedb.org/3/person/${winner.tmdbId}?language=en-US`
          : `https://api.themoviedb.org/3/person/${winner.tmdbId}?language=en-US&api_key=${encodeURIComponent(key)}`;
        const res = await fetch(url, {
          headers,
          next: { revalidate: 604800 },
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.profile_path) {
            photoUrl = `https://image.tmdb.org/t/p/w300${data.profile_path}`;
          }
        }
      } catch {}

      return {
        ...winner,
        slug: toPersonSlug(winner.name, winner.tmdbId),
        photoUrl,
      };
    })
  );
}

export default async function AwardsPage() {
  const hydratedWinners = await hydrateWinnerPhotos(CELEBRITY_WINNERS);
  return <AwardsWinnersClient winners={hydratedWinners} />;
}
